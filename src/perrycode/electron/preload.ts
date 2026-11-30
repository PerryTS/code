/*---------------------------------------------------------------------------------------------
 *  PerryCode preload: installs the host bridge (see common/host.ts) on the page.
 *--------------------------------------------------------------------------------------------*/

import { contextBridge, ipcRenderer } from 'electron';
import { featureBridges } from 'perrycode:features/preload';
import type { IHostOpenDialogOptions, IHostSaveDialogOptions } from '../common/host';

const info = ipcRenderer.sendSync('perrycode:info') as { platform: string; homeDir: string; userDataDir: string; initialFolder?: string; titleBarInsetLeft: number; features: string[] };

const fsCall = (op: string, ...args: unknown[]) => ipcRenderer.invoke('perrycode:fs', op, ...args);

const features: Record<string, unknown> = {};
for (const bridge of featureBridges) {
	if (info.features.includes(bridge.name)) {
		features[bridge.name] = bridge.create(ipcRenderer);
	}
}

contextBridge.exposeInMainWorld('perrycode', {
	platform: info.platform,
	homeDir: info.homeDir,
	userDataDir: info.userDataDir,
	initialFolder: info.initialFolder,
	titleBarInsetLeft: info.titleBarInsetLeft,
	fs: {
		stat: (path: string) => fsCall('stat', path),
		readdir: (path: string) => fsCall('readdir', path),
		readFile: (path: string) => fsCall('readFile', path),
		writeFile: (path: string, content: Uint8Array, opts: unknown) => fsCall('writeFile', path, content, opts),
		mkdir: (path: string) => fsCall('mkdir', path),
		delete: (path: string, opts: unknown) => fsCall('delete', path, opts),
		rename: (from: string, to: string, opts: unknown) => fsCall('rename', from, to, opts),
		copy: (from: string, to: string, opts: unknown) => fsCall('copy', from, to, opts),
		watch: (id: number, path: string, recursive: boolean) => fsCall('watch', id, path, recursive),
		unwatch: (id: number) => fsCall('unwatch', id),
		onDidChange: (listener: (id: number, changes: unknown[]) => void) => {
			ipcRenderer.on('perrycode:fs-change', (_event, id: number, changes: unknown[]) => listener(id, changes));
		}
	},
	openExternal: (url: string) => ipcRenderer.invoke('perrycode:openExternal', url),
	setTitle: (title: string) => ipcRenderer.send('perrycode:setTitle', title),
	dialogs: {
		showOpenDialog: (options: IHostOpenDialogOptions) => ipcRenderer.invoke('perrycode:showOpenDialog', options),
		showSaveDialog: (options: IHostSaveDialogOptions) => ipcRenderer.invoke('perrycode:showSaveDialog', options)
	},
	windows: {
		openWindow: (folder: string | undefined) => ipcRenderer.invoke('perrycode:openWindow', folder),
		closeWindow: () => ipcRenderer.invoke('perrycode:closeWindow')
	},
	features
});
