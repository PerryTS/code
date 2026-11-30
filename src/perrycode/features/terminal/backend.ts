/*---------------------------------------------------------------------------------------------
 *  Feature terminal, renderer part: the terminal backend over the host API (api.ts).
 *
 *  Upstream's desktop backend (contrib/terminal/electron-browser/localTerminalBackend.ts) talks
 *  to a separate pty host process with persistence, revival and shell integration injection.
 *  PerryCode has one process per terminal in the host and nothing else: terminals end with the
 *  window, as on the web.
 *--------------------------------------------------------------------------------------------*/

import { Emitter, Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { OperatingSystem, OS } from '../../../vs/base/common/platform.js';
import { Registry } from '../../../vs/platform/registry/common/platform.js';
import {
	IProcessEnvironment, IProcessPropertyMap, IPtyHostLatencyMeasurement, IShellLaunchConfig, ITerminalBackend, ITerminalBackendRegistry,
	ITerminalChildProcess, ITerminalLaunchError, ITerminalLaunchResult, ITerminalProfile, ITerminalsLayoutInfo, ProcessPropertyType, TerminalExtensions
} from '../../../vs/platform/terminal/common/terminal.js';
import { IWorkbenchContribution } from '../../../vs/workbench/common/contributions.js';
import { BasePty } from '../../../vs/workbench/contrib/terminal/common/basePty.js';
import { ITerminalInstanceService, ITerminalService } from '../../../vs/workbench/contrib/terminal/browser/terminal.js';
import { getHostFeature } from '../../common/host.js';
import type { ITerminalHost, ITerminalHostInfo, ITerminalHostProfile } from './api.js';

let nextId = 1;

class PerryPty extends BasePty implements ITerminalChildProcess {
	private _started = false;
	private _exited = false;

	constructor(
		id: number,
		private readonly _host: ITerminalHost,
		private readonly _file: string,
		private readonly _args: string[],
		private readonly _cwd: string,
		private readonly _env: { [key: string]: string },
		cols: number,
		rows: number
	) {
		super(id, false);
		this._lastDimensions.cols = cols;
		this._lastDimensions.rows = rows;
		this._properties.initialCwd = _cwd;
		this._properties.cwd = _cwd;
	}

	async start(): Promise<ITerminalLaunchError | ITerminalLaunchResult | undefined> {
		this._started = true;
		let pid: number;
		try {
			pid = await this._host.spawn(this.id, { file: this._file, args: this._args, cwd: this._cwd, cols: this._lastDimensions.cols, rows: this._lastDimensions.rows, env: this._env });
		} catch (error) {
			const message = error instanceof Error ? error.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '') : String(error);
			return { message: `Starting "${this._file}" failed: ${message}` };
		}
		this.handleReady({
			pid,
			cwd: this._cwd,
			windowsPty: OS === OperatingSystem.Windows ? { backend: 'conpty', buildNumber: 19045 } : undefined
		});
		this.handleDidChangeProperty({ type: ProcessPropertyType.Title, value: basename(this._file) });
		return undefined;
	}

	/** Called by the backend for events of this terminal. */
	acceptTitle(title: string): void {
		this.handleDidChangeProperty({ type: ProcessPropertyType.Title, value: title });
	}

	acceptExit(exitCode: number | undefined): void {
		this._exited = true;
		this.handleExit(exitCode);
	}

	shutdown(_immediate: boolean): void {
		if (this._started && !this._exited) {
			this._host.kill(this.id);
		}
	}

	input(data: string): void {
		if (!this._exited) {
			this._host.write(this.id, data);
		}
	}

	async processBinary(data: string): Promise<void> {
		this.input(data);
	}

	sendSignal(signal: string): void {
		if (!this._exited) {
			this._host.kill(this.id, signal);
		}
	}

	resize(cols: number, rows: number): void {
		if (this._lastDimensions.cols === cols && this._lastDimensions.rows === rows) {
			return;
		}
		this._lastDimensions.cols = cols;
		this._lastDimensions.rows = rows;
		if (this._started && !this._exited) {
			this._host.resize(this.id, cols, rows);
		}
	}

	clearBuffer(): void { }
	acknowledgeDataEvent(_charCount: number): void { }
	async setUnicodeVersion(_version: '6' | '11'): Promise<void> { }

	async refreshProperty<T extends ProcessPropertyType>(type: T): Promise<IProcessPropertyMap[T]> {
		return this._properties[type];
	}

	async updateProperty<T extends ProcessPropertyType>(type: T, value: IProcessPropertyMap[T]): Promise<void> {
		this._properties[type] = value;
	}
}

function basename(file: string): string {
	return file.split(/[\\/]/).pop() || file;
}

interface IConfiguredProfile {
	path?: string | string[];
	args?: string[] | string;
	icon?: string;
	color?: string;
	overrideName?: boolean;
	env?: ITerminalProfile['env'];
}

export class PerryTerminalBackend extends Disposable implements ITerminalBackend {
	readonly remoteAuthority = undefined;
	readonly isResponsive = true;
	readonly whenReady = Promise.resolve();
	setReady(): void { }

	readonly onPtyHostUnresponsive = Event.None;
	readonly onPtyHostResponsive = Event.None;
	readonly onPtyHostRestart = Event.None;
	private readonly _onDidRequestDetach = this._register(new Emitter<{ requestId: number; workspaceId: string; instanceId: number }>());
	readonly onDidRequestDetach = this._onDidRequestDetach.event;

	private readonly _ptys = new Map<number, PerryPty>();
	private _info: Promise<ITerminalHostInfo> | undefined;

	constructor(private readonly _host: ITerminalHost) {
		super();
		_host.onEvent(event => {
			const pty = this._ptys.get(event.id);
			if (!pty) {
				return;
			}
			switch (event.type) {
				case 'data': pty.handleData(event.data); break;
				case 'title': pty.acceptTitle(event.title); break;
				case 'exit': this._ptys.delete(event.id); pty.acceptExit(event.exitCode); break;
			}
		});
	}

	private info(): Promise<ITerminalHostInfo> {
		this._info ??= this._host.info();
		return this._info;
	}

	async createProcess(shellLaunchConfig: IShellLaunchConfig, cwd: string, cols: number, rows: number, _unicodeVersion: '6' | '11', env: IProcessEnvironment): Promise<ITerminalChildProcess> {
		const file = shellLaunchConfig.executable || (await this.info()).defaultShell;
		const args = shellLaunchConfig.args === undefined ? [] : typeof shellLaunchConfig.args === 'string' ? shellLaunchConfig.args.split(' ').filter(Boolean) : shellLaunchConfig.args;
		const plainEnv: { [key: string]: string } = {};
		for (const [key, value] of Object.entries(env)) {
			if (typeof value === 'string') {
				plainEnv[key] = value;
			}
		}
		const pty = new PerryPty(nextId++, this._host, file, args, cwd, plainEnv, cols, rows);
		this._ptys.set(pty.id, pty);
		return pty;
	}

	async getDefaultSystemShell(): Promise<string> {
		return (await this.info()).defaultShell;
	}

	async getProfiles(profiles: unknown, defaultProfile: unknown, includeDetectedProfiles?: boolean): Promise<ITerminalProfile[]> {
		const info = await this.info();
		const configured = (profiles && typeof profiles === 'object' ? profiles : {}) as { [name: string]: IConfiguredProfile | null };
		const result: ITerminalProfile[] = [];
		const toProfile = (name: string, detected: ITerminalHostProfile | undefined, config: IConfiguredProfile | undefined): ITerminalProfile | undefined => {
			const configuredPath = Array.isArray(config?.path) ? config.path[0] : config?.path;
			const path = detected?.path ?? configuredPath;
			if (!path) {
				return undefined;
			}
			return {
				profileName: name,
				path,
				args: config?.args ?? detected?.args,
				icon: config?.icon ? { id: config.icon } : undefined,
				color: config?.color,
				overrideName: config?.overrideName,
				env: config?.env,
				isDefault: false,
				isAutoDetected: !config
			};
		};
		if (includeDetectedProfiles !== false) {
			for (const detected of info.profiles) {
				const config = configured[detected.name];
				if (config === null) {
					continue; // hidden by the user
				}
				const profile = toProfile(detected.name, detected, config ?? undefined);
				if (profile) {
					result.push(profile);
				}
			}
		}
		// Profiles the user added with an absolute path.
		for (const [name, config] of Object.entries(configured)) {
			const configuredPath = Array.isArray(config?.path) ? config.path[0] : config?.path;
			if (config && configuredPath && /^([a-zA-Z]:)?[\\/]/.test(configuredPath) && !result.some(profile => profile.profileName === name)) {
				const profile = toProfile(name, undefined, config);
				if (profile) {
					result.push(profile);
				}
			}
		}
		const defaultName = typeof defaultProfile === 'string' && result.some(profile => profile.profileName === defaultProfile)
			? defaultProfile
			: result.find(profile => profile.path === info.defaultShell)?.profileName ?? result[0]?.profileName;
		for (const profile of result) {
			profile.isDefault = profile.profileName === defaultName;
		}
		return result;
	}

	async getEnvironment(): Promise<IProcessEnvironment> {
		return { ...(await this.info()).env };
	}

	async getShellEnvironment(): Promise<IProcessEnvironment | undefined> {
		return { ...(await this.info()).env };
	}

	// Persistence, revival, detaching and the pty host's own machinery do not exist here.
	async attachToProcess(): Promise<ITerminalChildProcess | undefined> { return undefined; }
	async attachToRevivedProcess(): Promise<ITerminalChildProcess | undefined> { return undefined; }
	async listProcesses() { return []; }
	async getLatency(): Promise<IPtyHostLatencyMeasurement[]> { return []; }
	async getWslPath(original: string): Promise<string> { return original; }
	async setTerminalLayoutInfo(): Promise<void> { }
	async updateTitle(): Promise<void> { }
	async updateIcon(): Promise<void> { }
	async setNextCommandId(): Promise<void> { }
	async getTerminalLayoutInfo(): Promise<ITerminalsLayoutInfo | undefined> { return undefined; }
	async getPerformanceMarks() { return []; }
	async reduceConnectionGraceTime(): Promise<void> { }
	async requestDetachInstance() { return undefined; }
	async acceptDetachInstanceReply(): Promise<void> { }
	async persistTerminalState(): Promise<void> { }
	restartPtyHost(): void { }
	async installAutoReply(): Promise<void> { }
	async uninstallAllAutoReplies(): Promise<void> { }
}

/** Registers the backend when the host has the terminal; without it (iPad, browser) there is none. */
export class PerryTerminalBackendContribution implements IWorkbenchContribution {
	static readonly ID = 'perrycode.terminalBackend';

	constructor(
		@ITerminalInstanceService terminalInstanceService: ITerminalInstanceService,
		@ITerminalService terminalService: ITerminalService
	) {
		const host = getHostFeature<ITerminalHost>('terminal');
		if (!host) {
			return;
		}
		const backend = new PerryTerminalBackend(host);
		Registry.as<ITerminalBackendRegistry>(TerminalExtensions.Backend).registerTerminalBackend(backend);
		terminalInstanceService.didRegisterBackend(backend);
		// The terminal service starts with "can run processes" = `!isWeb`; the host can.
		terminalService.registerProcessSupport(true);
	}
}
