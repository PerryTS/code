/*---------------------------------------------------------------------------------------------
 *  Feature terminal, host part: one PTY per terminal (see api.ts).
 *
 *  Uses only the `node-pty` subset Perry's runtime implements natively (spawn with name, cols,
 *  rows, cwd, env; onData, onExit, write, resize, kill, process), so Feather compiles this file
 *  as it is. Under Electron the node-pty package provides it (a native module, outside the bundle:
 *  "hostModules" in feature.json).
 *--------------------------------------------------------------------------------------------*/

import { ipcMain } from 'electron';
import * as fs from 'fs';
import * as path from 'path';
import * as pty from 'node-pty';
import type { FeatureHostRegistration } from '../types';
import type { ITerminalHostInfo, ITerminalHostProfile, ITerminalHostSpawnOptions, TerminalHostEvent } from './api';

/** Output is sent in batches: a PTY delivers many small chunks. */
const FLUSH_DELAY_MS = 5;
/** The foreground process name (tab title) is checked at most this often. */
const TITLE_INTERVAL_MS = 200;

interface ITerminal {
	readonly process: pty.IPty;
	readonly sender: Electron.WebContents;
	pending: string;
	flushTimer: ReturnType<typeof setTimeout> | undefined;
	title: string;
	titleCheckedAt: number;
}

const terminals = new Map<string, ITerminal>();
const trackedSenders = new Set<number>();
const keyOf = (sender: Electron.WebContents, id: number) => `${sender.id}:${id}`;

function send(sender: Electron.WebContents, event: TerminalHostEvent): void {
	if (!sender.isDestroyed()) {
		sender.send('perrycode:terminal:event', event);
	}
}

function flush(id: number, terminal: ITerminal): void {
	terminal.flushTimer = undefined;
	if (terminal.pending) {
		send(terminal.sender, { type: 'data', id, data: terminal.pending });
		terminal.pending = '';
	}
	const now = Date.now();
	if (now - terminal.titleCheckedAt >= TITLE_INTERVAL_MS) {
		terminal.titleCheckedAt = now;
		const title = processTitle(terminal.process);
		if (title && title !== terminal.title) {
			terminal.title = title;
			send(terminal.sender, { type: 'title', id, title });
		}
	}
}

function processTitle(process: pty.IPty): string {
	try {
		return path.basename(process.process ?? '');
	} catch {
		return '';
	}
}

function killAllOf(sender: Electron.WebContents): void {
	const prefix = `${sender.id}:`;
	for (const [key, terminal] of terminals) {
		if (key.startsWith(prefix)) {
			terminals.delete(key);
			try { terminal.process.kill(); } catch { /* already gone */ }
		}
	}
}

function trackSender(sender: Electron.WebContents): void {
	if (trackedSenders.has(sender.id)) {
		return;
	}
	trackedSenders.add(sender.id);
	const senderId = sender.id;
	// A reload (opening another folder) or a closed window ends its terminals.
	sender.on('did-start-navigation', details => { if (details.isMainFrame && !details.isSameDocument) { killAllOf(sender); } });
	sender.once('destroyed', () => { trackedSenders.delete(senderId); killAllOf(sender); });
}

function defaultShell(): string {
	if (process.platform === 'win32') {
		return process.env['ComSpec'] || 'C:\\Windows\\System32\\cmd.exe';
	}
	return process.env['SHELL'] || (process.platform === 'darwin' ? '/bin/zsh' : '/bin/sh');
}

function isFile(file: string): boolean {
	try {
		return fs.statSync(file).isFile();
	} catch {
		return false;
	}
}

function detectProfiles(shell: string): ITerminalHostProfile[] {
	const profiles: ITerminalHostProfile[] = [];
	const add = (name: string, file: string, args?: string[]) => {
		if (!profiles.some(profile => profile.name === name) && isFile(file)) {
			profiles.push({ name, path: file, args });
		}
	};
	if (process.platform === 'win32') {
		const windir = process.env['windir'] || 'C:\\Windows';
		add('PowerShell', path.join(windir, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'));
		add('Command Prompt', path.join(windir, 'System32', 'cmd.exe'));
		add('Git Bash', path.join(process.env['ProgramFiles'] || 'C:\\Program Files', 'Git', 'bin', 'bash.exe'), ['--login', '-i']);
		return profiles;
	}
	add(path.basename(shell), shell);
	let shells: string[] = [];
	try {
		shells = fs.readFileSync('/etc/shells', 'utf8').split('\n').map(line => line.trim()).filter(line => line.startsWith('/'));
	} catch {
		// no /etc/shells: the default shell only
	}
	for (const file of shells) {
		add(path.basename(file), file);
	}
	return profiles;
}

function hostEnvironment(): { [key: string]: string } {
	const env: { [key: string]: string } = {};
	for (const [key, value] of Object.entries(process.env)) {
		if (typeof value === 'string') {
			env[key] = value;
		}
	}
	return env;
}

const register: FeatureHostRegistration = () => {
	ipcMain.handle('perrycode:terminal:info', async (): Promise<ITerminalHostInfo> => {
		const shell = defaultShell();
		return { defaultShell: shell, profiles: detectProfiles(shell), env: hostEnvironment() };
	});

	ipcMain.handle('perrycode:terminal:spawn', async (event, id: number, options: ITerminalHostSpawnOptions): Promise<number> => {
		const sender = event.sender;
		trackSender(sender);
		const key = keyOf(sender, id);
		if (terminals.has(key)) {
			throw new Error(`terminal ${id} exists`);
		}
		const cwd = options.cwd && fs.existsSync(options.cwd) ? options.cwd : (process.env['HOME'] || process.cwd());
		const child = pty.spawn(options.file, options.args, {
			name: 'xterm-256color',
			cols: Math.max(1, options.cols | 0),
			rows: Math.max(1, options.rows | 0),
			cwd,
			env: options.env
		});
		const terminal: ITerminal = { process: child, sender, pending: '', flushTimer: undefined, title: '', titleCheckedAt: 0 };
		terminals.set(key, terminal);
		child.onData(data => {
			terminal.pending += data;
			terminal.flushTimer ??= setTimeout(() => flush(id, terminal), FLUSH_DELAY_MS);
		});
		child.onExit(({ exitCode }) => {
			if (terminal.flushTimer !== undefined) {
				clearTimeout(terminal.flushTimer);
			}
			flush(id, terminal);
			terminals.delete(key);
			send(sender, { type: 'exit', id, exitCode });
		});
		return child.pid;
	});

	ipcMain.on('perrycode:terminal:write', (event, id: number, data: string) => {
		terminals.get(keyOf(event.sender, id))?.process.write(data);
	});

	ipcMain.on('perrycode:terminal:resize', (event, id: number, cols: number, rows: number) => {
		const terminal = terminals.get(keyOf(event.sender, id));
		if (terminal && cols > 0 && rows > 0) {
			try { terminal.process.resize(cols | 0, rows | 0); } catch { /* exited meanwhile */ }
		}
	});

	ipcMain.on('perrycode:terminal:kill', (event, id: number, signal?: string) => {
		const terminal = terminals.get(keyOf(event.sender, id));
		if (terminal) {
			try { terminal.process.kill(process.platform === 'win32' ? undefined : signal); } catch { /* already gone */ }
		}
	});
};

export default register;
