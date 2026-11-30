/*---------------------------------------------------------------------------------------------
 *  PerryCode host bridge contract.
 *
 *  The renderer is a plain web page. Everything it needs from the machine goes through this one
 *  object, which the Electron preload script (or the Perry Feather desktop bridge) installs as
 *  `window.perrycode`. Without it the workbench still runs, on an in-memory file system.
 *  Keep it small, serializable and promise based: every call is one IPC round trip.
 *
 *  On Perry Feather the Electron main process (src/perrycode/electron) is compiled by Perry and
 *  runs in-process as a Node agent; the IPC channels become compile-time typed channels. So keep
 *  channel names literal and arguments plain data (no functions, no class instances).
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

export interface IHostFileFilter {
	readonly name: string;
	readonly extensions: string[];
}

export interface IHostOpenDialogOptions {
	readonly title?: string;
	readonly defaultPath?: string;
	readonly buttonLabel?: string;
	readonly filters?: IHostFileFilter[];
	readonly files: boolean;
	readonly folders: boolean;
	readonly multiple: boolean;
}

export interface IHostSaveDialogOptions {
	readonly title?: string;
	readonly defaultPath?: string;
	readonly buttonLabel?: string;
	readonly filters?: IHostFileFilter[];
}

/** Native open / save dialogs. Optional: without it the workbench uses its quick-pick dialog. */
export interface IHostDialogs {
	/** Absolute paths, or undefined when cancelled. */
	showOpenDialog(options: IHostOpenDialogOptions): Promise<string[] | undefined>;
	showSaveDialog(options: IHostSaveDialogOptions): Promise<string | undefined>;
}

/** More than one window. Optional: without it "new window" is not offered by the host. */
export interface IHostWindows {
	/** Opens a new window on `folder`, or an empty window. */
	openWindow(folder: string | undefined): Promise<void>;
	/** Closes this window. */
	closeWindow(): Promise<void>;
}

export interface IPerryCodeHost {
	readonly platform: string;
	readonly homeDir: string;
	/** Directory for settings, keybindings, snippets and UI state. */
	readonly userDataDir: string;
	/** Folder this window was opened on (command line or `openWindow`), if any. */
	readonly initialFolder?: string;
	/**
	 * Space the native window frame keeps for itself at the left of the title bar (macOS traffic
	 * lights when the title bar is drawn by the page), in CSS pixels. 0 or absent: none.
	 */
	readonly titleBarInsetLeft?: number;
	readonly fs: IHostFs;
	openExternal(url: string): Promise<void>;
	setTitle(title: string): void;

	// Optional capabilities. A host that lacks one leaves it out; the workbench degrades.
	readonly dialogs?: IHostDialogs;
	readonly windows?: IHostWindows;
	/**
	 * Capabilities contributed by feature modules (src/perrycode/features/<name>/preload.ts),
	 * keyed by feature name. A feature checks for its own entry and hides itself without it.
	 */
	readonly features?: { readonly [name: string]: unknown };
}

export function getHostFeature<T>(name: string): T | undefined {
	return getHost()?.features?.[name] as T | undefined;
}

export function getHost(): IPerryCodeHost | undefined {
	return (globalThis as { perrycode?: IPerryCodeHost }).perrycode;
}
