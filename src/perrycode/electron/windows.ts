/*---------------------------------------------------------------------------------------------
 *  PerryCode host: windows (IHostWindows in common/host.ts) and the application menu.
 *
 *  Every window shows one folder (or none). The folder a window was opened on is remembered per
 *  web contents, so `perrycode:info` answers each window with its own folder.
 *--------------------------------------------------------------------------------------------*/

import { app, BrowserWindow, ipcMain, Menu, MenuItemConstructorOptions } from 'electron';
import * as fs from 'fs';
import * as path from 'path';

/** Width the macOS traffic lights take in a window whose title bar is drawn by the page. */
const MAC_TRAFFIC_LIGHTS_WIDTH = 78;

const folders = new Map<number, string | undefined>();

export function folderOf(contents: Electron.WebContents): string | undefined {
	return folders.get(contents.id);
}

export function titleBarInsetLeft(): number {
	return process.platform === 'darwin' ? MAC_TRAFFIC_LIGHTS_WIDTH : 0;
}

export function createWindow(folder: string | undefined, preload: string | undefined): BrowserWindow {
	const focused = BrowserWindow.getFocusedWindow();
	const [x, y] = focused ? focused.getPosition() : [undefined, undefined];
	const window = new BrowserWindow({
		width: 1280,
		height: 800,
		// Cascade new windows from the focused one, like VS Code.
		...(x !== undefined && y !== undefined ? { x: x + 30, y: y + 30 } : {}),
		minWidth: 400,
		minHeight: 270,
		backgroundColor: '#1f1f1f',
		title: 'PerryCode',
		show: false,
		// macOS: the workbench draws the title bar (menus, command center); the traffic lights sit
		// on top of it. Elsewhere the native frame stays and the workbench draws its menu bar below.
		...(process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 12, y: 10 } } : {}),
		webPreferences: {
			preload,
			contextIsolation: true,
			nodeIntegration: false,
			sandbox: false
		}
	});
	const contentsId = window.webContents.id;
	folders.set(contentsId, folder);
	window.on('closed', () => folders.delete(contentsId));
	window.once('ready-to-show', () => window.show());
	window.loadFile(path.join(__dirname, 'index.html'));
	return window;
}

export function registerWindows(preload: string | undefined): void {
	ipcMain.handle('perrycode:openWindow', async (_event, folder: string | undefined) => {
		createWindow(typeof folder === 'string' ? folder : undefined, preload);
	});
	ipcMain.handle('perrycode:closeWindow', async event => {
		BrowserWindow.fromWebContents(event.sender)?.close();
	});
}

/** A directory named on a command line, resolved against `cwd`. */
export function folderFromArgs(args: string[], cwd: string): string | undefined {
	const candidate = args.filter(arg => !arg.startsWith('-')).at(-1);
	if (!candidate) {
		return undefined;
	}
	const resolved = path.resolve(cwd, candidate);
	try {
		return fs.statSync(resolved).isDirectory() ? resolved : undefined;
	} catch {
		return undefined;
	}
}

/**
 * The workbench draws its own menus. The native menu only carries what the OS expects:
 * on macOS the application menu and the clipboard roles (text fields need them for ⌘C/⌘V);
 * no item may own a shortcut the workbench uses (⌘W closes an editor, not the window).
 */
export function installApplicationMenu(): void {
	if (process.platform !== 'darwin') {
		Menu.setApplicationMenu(null);
		return;
	}
	const template: MenuItemConstructorOptions[] = [
		{
			label: app.name,
			submenu: [
				{ role: 'about' },
				{ type: 'separator' },
				{ role: 'services' },
				{ type: 'separator' },
				{ role: 'hide' },
				{ role: 'hideOthers' },
				{ role: 'unhide' },
				{ type: 'separator' },
				{ role: 'quit' }
			]
		},
		{
			label: 'Edit',
			submenu: [
				{ role: 'cut' },
				{ role: 'copy' },
				{ role: 'paste' },
				{ role: 'selectAll' }
			]
		},
		{
			role: 'window',
			submenu: [
				{ role: 'minimize' },
				{ role: 'zoom' },
				{ type: 'separator' },
				{ role: 'front' }
			]
		}
	];
	Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
