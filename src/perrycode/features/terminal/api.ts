/*---------------------------------------------------------------------------------------------
 *  Feature terminal: the host API (window.perrycode.features.terminal).
 *
 *  One PTY per terminal. The host owns the processes; the page addresses them by an id it picks.
 *  Plain data only (Feather: typed IPC). The host implements it with the `node-pty` API subset
 *  that Perry's runtime provides natively (spawn, onData, onExit, write, resize, kill, process),
 *  so the same code serves Electron (the node-pty package) and Feather (Perry's own PTY).
 *--------------------------------------------------------------------------------------------*/

export interface ITerminalHostProfile {
	readonly name: string;
	readonly path: string;
	readonly args?: string[];
}

export interface ITerminalHostInfo {
	/** The user's login shell (SHELL, or ComSpec on Windows). */
	readonly defaultShell: string;
	/** Shells found on this machine. */
	readonly profiles: ITerminalHostProfile[];
	/** The host process environment, the base of every terminal's environment. */
	readonly env: { [key: string]: string };
}

export interface ITerminalHostSpawnOptions {
	readonly file: string;
	readonly args: string[];
	readonly cwd: string;
	readonly cols: number;
	readonly rows: number;
	readonly env: { [key: string]: string };
}

export type TerminalHostEvent =
	| { readonly type: 'data'; readonly id: number; readonly data: string }
	| { readonly type: 'title'; readonly id: number; readonly title: string }
	| { readonly type: 'exit'; readonly id: number; readonly exitCode: number | undefined };

export interface ITerminalHost {
	info(): Promise<ITerminalHostInfo>;
	/** Starts a process; resolves with its pid or rejects with the reason it could not start. */
	spawn(id: number, options: ITerminalHostSpawnOptions): Promise<number>;
	write(id: number, data: string): void;
	resize(id: number, cols: number, rows: number): void;
	kill(id: number, signal?: string): void;
	onEvent(listener: (event: TerminalHostEvent) => void): void;
}
