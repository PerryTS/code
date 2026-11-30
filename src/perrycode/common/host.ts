/*---------------------------------------------------------------------------------------------
 *  PerryCode host bridge contract.
 *
 *  The renderer is a plain web page. Everything it needs from the machine goes through this one
 *  object, which the Electron preload script (or the Perry Feather desktop bridge) installs as
 *  `window.perrycode`. Without it the workbench still runs, on an in-memory file system.
 *  Keep it small, serializable and promise based: every call is one IPC round trip.
 *--------------------------------------------------------------------------------------------*/

export const enum HostFileType {
	File = 1,
	Directory = 2,
	SymbolicLink = 64
}

export interface IHostStat {
	readonly type: number;
	readonly ctime: number;
	readonly mtime: number;
	readonly size: number;
	readonly readonly?: boolean;
}

/** `code` is a FileSystemProviderErrorCode name, e.g. `EntryNotFound`. */
export interface IHostFsError {
	readonly code: string;
	readonly message: string;
}

export interface IHostFileChange {
	/** 0 updated, 1 added, 2 deleted (FileChangeType) */
	readonly type: number;
	readonly path: string;
}

export interface IHostFs {
	stat(path: string): Promise<IHostStat>;
	readdir(path: string): Promise<[string, number][]>;
	readFile(path: string): Promise<Uint8Array>;
	writeFile(path: string, content: Uint8Array, opts: { create: boolean; overwrite: boolean }): Promise<void>;
	mkdir(path: string): Promise<void>;
	delete(path: string, opts: { recursive: boolean }): Promise<void>;
	rename(from: string, to: string, opts: { overwrite: boolean }): Promise<void>;
	copy(from: string, to: string, opts: { overwrite: boolean }): Promise<void>;
	watch(id: number, path: string, recursive: boolean): Promise<void>;
	unwatch(id: number): Promise<void>;
	onDidChange(listener: (id: number, changes: IHostFileChange[]) => void): void;
}

export interface IPerryCodeHost {
	readonly platform: string;
	readonly homeDir: string;
	/** Directory for settings, keybindings, snippets and UI state. */
	readonly userDataDir: string;
	/** Folder passed on the command line, if any. */
	readonly initialFolder?: string;
	readonly fs: IHostFs;
	openExternal(url: string): Promise<void>;
	setTitle(title: string): void;
}

export function getHost(): IPerryCodeHost | undefined {
	return (globalThis as { perrycode?: IPerryCodeHost }).perrycode;
}
