/*---------------------------------------------------------------------------------------------
 *  Feature terminal, preload part: window.perrycode.features.terminal (see api.ts).
 *--------------------------------------------------------------------------------------------*/

import type { FeatureBridgeFactory } from '../types';
import type { ITerminalHost, ITerminalHostSpawnOptions, TerminalHostEvent } from './api';

const create: FeatureBridgeFactory = (ipc): ITerminalHost => ({
	info: () => ipc.invoke('perrycode:terminal:info'),
	spawn: (id: number, options: ITerminalHostSpawnOptions) => ipc.invoke('perrycode:terminal:spawn', id, options),
	write: (id: number, data: string) => ipc.send('perrycode:terminal:write', id, data),
	resize: (id: number, cols: number, rows: number) => ipc.send('perrycode:terminal:resize', id, cols, rows),
	kill: (id: number, signal?: string) => ipc.send('perrycode:terminal:kill', id, signal),
	onEvent: (listener: (event: TerminalHostEvent) => void) => {
		ipc.on('perrycode:terminal:event', (_event, hostEvent: TerminalHostEvent) => listener(hostEvent));
	}
});

export default create;
