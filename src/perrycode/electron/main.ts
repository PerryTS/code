/*---------------------------------------------------------------------------------------------
 *  PerryCode Electron main process.
 *
 *  Deliberately small: windows, one preload, the file system bridge, native dialogs, and the
 *  host parts of the enabled feature modules. No shared process, no utility processes, no
 *  extension host, no native node modules. On Perry Feather this file is compiled by Perry and
 *  runs in-process (see common/host.ts), so it only uses electron and node built-ins.
 *--------------------------------------------------------------------------------------------*/

import { app, BrowserWindow, ipcMain, shell } from 'electron';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { featureHosts } from 'perrycode:features/main';
import { registerDialogs } from './dialogs';
import { registerFileSystem } from './fs';
import { createWindow, folderFromArgs, folderOf, installApplicationMenu, registerWindows, titleBarInsetLeft } from './windows';

const userDataDir = process.env['PERRYCODE_USER_DATA'] || path.join(os.homedir(), '.perrycode');
const smoke = process.env['PERRYCODE_SMOKE'];

// Keep Chromium's own profile (IndexedDB, caches) inside the PerryCode data directory.
app.setPath('userData', path.join(userDataDir, 'host'));

// PERRYCODE_NO_HOST=1 runs the page without the bridge (in-memory demo workspace), which is how a
// renderer-only bring-up on a new host behaves.
const preload = process.env['PERRYCODE_NO_HOST'] ? undefined : path.join(__dirname, 'preload.cjs');

// One instance per user data directory: `perrycode <folder>` while it runs opens a new window.
if (!smoke && !app.requestSingleInstanceLock({ cwd: process.cwd() })) {
	app.quit();
} else {
	start();
}

function start(): void {
	app.on('second-instance', (_event, argv, workingDirectory) => {
		createWindow(folderFromArgs(argv.slice(app.isPackaged ? 1 : 2), workingDirectory), preload);
	});

	ipcMain.on('perrycode:info', event => {
		event.returnValue = {
			platform: process.platform,
			homeDir: os.homedir(),
			userDataDir,
			initialFolder: folderOf(event.sender),
			titleBarInsetLeft: titleBarInsetLeft(),
			features: featureHosts.map(feature => feature.name)
		};
	});

	ipcMain.handle('perrycode:openExternal', async (_event, url: string) => {
		if (/^(https?|mailto):/i.test(url)) {
			await shell.openExternal(url);
		}
	});

	ipcMain.on('perrycode:setTitle', (event, title: string) => {
		BrowserWindow.fromWebContents(event.sender)?.setTitle(String(title));
	});

	registerFileSystem();
	registerDialogs();
	registerWindows(preload);
	for (const feature of featureHosts) {
		feature.register();
	}

	app.whenReady().then(() => {
		fs.mkdirSync(userDataDir, { recursive: true });
		installApplicationMenu();
		const window = createWindow(folderFromArgs(process.argv.slice(app.isPackaged ? 1 : 2), process.cwd()), preload);
		if (smoke) {
			// Test harness hook; see scripts/smoke.mjs.
			// eslint-disable-next-line @typescript-eslint/no-require-imports
			require(smoke)(window, app);
		}
	});

	// macOS keeps the application running without windows, like VS Code.
	app.on('window-all-closed', () => {
		if (process.platform !== 'darwin' || smoke) {
			app.quit();
		}
	});
	app.on('activate', () => {
		if (BrowserWindow.getAllWindows().length === 0) {
			createWindow(undefined, preload);
		}
	});
}
