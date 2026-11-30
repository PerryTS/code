/*---------------------------------------------------------------------------------------------
 *  PerryCode Electron main process.
 *
 *  Deliberately tiny: one window, one preload, and a file system bridge. No shared process,
 *  no utility processes, no extension host, no native node modules. Uses only
 *  electron {app, BrowserWindow, ipcMain, shell} and node {fs, path, os}.
 *--------------------------------------------------------------------------------------------*/

import { app, BrowserWindow, ipcMain, shell } from 'electron';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const userDataDir = process.env['PERRYCODE_USER_DATA'] || path.join(os.homedir(), '.perrycode');

// Keep Chromium's own profile (IndexedDB, caches) inside the PerryCode data directory.
app.setPath('userData', path.join(userDataDir, 'host'));

function initialFolder(): string | undefined {
	const args = process.argv.slice(app.isPackaged ? 1 : 2).filter(arg => !arg.startsWith('-'));
	const candidate = args[args.length - 1];
	if (!candidate) {
		return undefined;
	}
	const resolved = path.resolve(candidate);
	try {
		return fs.statSync(resolved).isDirectory() ? resolved : undefined;
	} catch {
		return undefined;
	}
}

//#region file system bridge

function fsError(error: NodeJS.ErrnoException): Error {
	let code = 'Unknown';
	switch (error.code) {
		case 'ENOENT': code = 'EntryNotFound'; break;
		case 'EEXIST': case 'ENOTEMPTY': code = 'EntryExists'; break;
		case 'ENOTDIR': code = 'EntryNotADirectory'; break;
		case 'EISDIR': code = 'EntryIsADirectory'; break;
		case 'EACCES': case 'EPERM': code = 'NoPermissions'; break;
	}
	// The code travels in the message: Electron only preserves the message across invoke().
	return new Error(`[${code}] ${error.message}`);
}

function fileType(stat: fs.Stats | fs.Dirent, link: boolean): number {
	return (stat.isDirectory() ? 2 : stat.isFile() ? 1 : 0) | (link ? 64 : 0);
}

async function exists(target: string): Promise<boolean> {
	try {
		await fs.promises.lstat(target);
		return true;
	} catch {
		return false;
	}
}

const watchers = new Map<number, fs.FSWatcher>();

const fsOps: Record<string, (sender: Electron.WebContents, ...args: any[]) => Promise<unknown>> = {
	async stat(_sender, target: string) {
		const lstat = await fs.promises.lstat(target);
		const link = lstat.isSymbolicLink();
		let stat = lstat;
		if (link) {
			try { stat = await fs.promises.stat(target); } catch { /* dangling link */ }
		}
		return { type: fileType(stat, link), ctime: stat.birthtimeMs, mtime: stat.mtimeMs, size: stat.size, readonly: (stat.mode & 0o200) === 0 };
	},
	async readdir(_sender, target: string) {
		const entries = await fs.promises.readdir(target, { withFileTypes: true });
		return Promise.all(entries.map(async entry => {
			if (!entry.isSymbolicLink()) {
				return [entry.name, fileType(entry, false)];
			}
			try {
				return [entry.name, fileType(await fs.promises.stat(path.join(target, entry.name)), true)];
			} catch {
				return [entry.name, 64];
			}
		}));
	},
	async readFile(_sender, target: string) {
		const buffer = await fs.promises.readFile(target);
		return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
	},
	async writeFile(_sender, target: string, content: Uint8Array, opts: { create: boolean; overwrite: boolean }) {
		const present = await exists(target);
		if (present && !opts.overwrite) {
			throw Object.assign(new Error('File already exists'), { code: 'EEXIST' });
		}
		if (!present && !opts.create) {
			throw Object.assign(new Error('File does not exist'), { code: 'ENOENT' });
		}
		await fs.promises.writeFile(target, content);
	},
	async mkdir(_sender, target: string) {
		await fs.promises.mkdir(target);
	},
	async delete(_sender, target: string, opts: { recursive: boolean }) {
		const stat = await fs.promises.lstat(target);
		if (stat.isDirectory()) {
			if (opts.recursive) {
				await fs.promises.rm(target, { recursive: true });
			} else {
				await fs.promises.rmdir(target);
			}
		} else {
			await fs.promises.unlink(target);
		}
	},
	async rename(_sender, from: string, to: string, opts: { overwrite: boolean }) {
		if (!opts.overwrite && from.toLowerCase() !== to.toLowerCase() && await exists(to)) {
			throw Object.assign(new Error('Target already exists'), { code: 'EEXIST' });
		}
		await fs.promises.rename(from, to);
	},
	async copy(_sender, from: string, to: string, opts: { overwrite: boolean }) {
		if (!opts.overwrite && await exists(to)) {
			throw Object.assign(new Error('Target already exists'), { code: 'EEXIST' });
		}
		await fs.promises.cp(from, to, { recursive: true, force: opts.overwrite });
	},
	async watch(sender, id: number, target: string, recursive: boolean) {
		let pending = new Map<string, number>();
		let timer: NodeJS.Timeout | undefined;
		const flush = async () => {
			timer = undefined;
			const batch = pending;
			pending = new Map();
			const changes: { type: number; path: string }[] = [];
			for (const file of batch.keys()) {
				// fs.watch only says "something happened": resolve to updated (0) or deleted (2).
				// The file service turns an update of an unknown path into an add.
				changes.push({ type: await exists(file) ? 0 : 2, path: file });
			}
			if (!sender.isDestroyed() && changes.length) {
				sender.send('perrycode:fs-change', id, changes);
			}
		};
		const watcher = fs.watch(target, { recursive, persistent: false }, (_event, filename) => {
			if (!filename) {
				return;
			}
			pending.set(path.join(target, filename.toString()), 0);
			timer ??= setTimeout(flush, 100);
		});
		watcher.on('error', () => { /* directory vanished */ });
		watchers.set(id, watcher);
	},
	async unwatch(_sender, id: number) {
		watchers.get(id)?.close();
		watchers.delete(id);
	}
};

ipcMain.handle('perrycode:fs', async (event, op: string, ...args: unknown[]) => {
	const handler = Object.prototype.hasOwnProperty.call(fsOps, op) ? fsOps[op] : undefined;
	if (!handler) {
		throw new Error(`[Unknown] unsupported file system operation ${op}`);
	}
	try {
		return await handler(event.sender, ...args);
	} catch (error) {
		throw fsError(error as NodeJS.ErrnoException);
	}
});

//#endregion

ipcMain.on('perrycode:info', event => {
	event.returnValue = { platform: process.platform, homeDir: os.homedir(), userDataDir, initialFolder: initialFolder() };
});

ipcMain.handle('perrycode:openExternal', async (_event, url: string) => {
	if (/^(https?|mailto):/i.test(url)) {
		await shell.openExternal(url);
	}
});

ipcMain.on('perrycode:setTitle', (event, title: string) => {
	BrowserWindow.fromWebContents(event.sender)?.setTitle(String(title));
});

function createWindow(): BrowserWindow {
	fs.mkdirSync(userDataDir, { recursive: true });
	const window = new BrowserWindow({
		width: 1280,
		height: 800,
		minWidth: 400,
		minHeight: 270,
		backgroundColor: '#1f1f1f',
		title: 'PerryCode',
		webPreferences: {
			// PERRYCODE_NO_HOST=1 runs the page without the bridge (in-memory demo workspace),
			// which is how a renderer-only bring-up on a new host behaves.
			preload: process.env['PERRYCODE_NO_HOST'] ? undefined : path.join(__dirname, 'preload.cjs'),
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: false
		}
	});
	window.loadFile(path.join(__dirname, 'index.html'));
	return window;
}

app.whenReady().then(() => {
	const window = createWindow();
	if (process.env['PERRYCODE_SMOKE']) {
		// Test harness hook; see scripts/smoke.mjs.
		// eslint-disable-next-line @typescript-eslint/no-require-imports
		require(process.env['PERRYCODE_SMOKE'])(window, app);
	}
});

app.on('window-all-closed', () => app.quit());
