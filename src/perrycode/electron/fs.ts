/*---------------------------------------------------------------------------------------------
 *  PerryCode host: file system bridge (IHostFs in common/host.ts). Node fs only.
 *--------------------------------------------------------------------------------------------*/

import { ipcMain } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

export function registerFileSystem(): void {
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
}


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

// Watcher ids are chosen by each window's renderer, so they are only unique per sender.
const watchers = new Map<string, fs.FSWatcher>();
const watcherKey = (sender: Electron.WebContents, id: number) => `${sender.id}:${id}`;

function disposeWatchersOf(sender: Electron.WebContents): void {
	const prefix = `${sender.id}:`;
	for (const [key, watcher] of watchers) {
		if (key.startsWith(prefix)) {
			watcher.close();
			watchers.delete(key);
		}
	}
}
const trackedSenders = new Set<number>();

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
		watchers.get(watcherKey(sender, id))?.close();
		watchers.set(watcherKey(sender, id), watcher);
		if (!trackedSenders.has(sender.id)) {
			trackedSenders.add(sender.id);
			const senderId = sender.id;
			// A reload (opening another folder) or a closed window drops all of its watchers.
			sender.on('did-start-navigation', details => { if (details.isMainFrame && !details.isSameDocument) { disposeWatchersOf(sender); } });
			sender.once('destroyed', () => { trackedSenders.delete(senderId); disposeWatchersOf(sender); });
		}
	},
	async unwatch(sender, id: number) {
		watchers.get(watcherKey(sender, id))?.close();
		watchers.delete(watcherKey(sender, id));
	}
};
