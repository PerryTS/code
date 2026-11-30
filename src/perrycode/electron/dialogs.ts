/*---------------------------------------------------------------------------------------------
 *  PerryCode host: native open / save dialogs (IHostDialogs in common/host.ts).
 *--------------------------------------------------------------------------------------------*/

import { BrowserWindow, dialog, ipcMain, OpenDialogOptions, SaveDialogOptions } from 'electron';
import type { IHostOpenDialogOptions, IHostSaveDialogOptions } from '../common/host';

export function registerDialogs(): void {
	ipcMain.handle('perrycode:showOpenDialog', async (event, options: IHostOpenDialogOptions) => {
		const properties: OpenDialogOptions['properties'] = ['createDirectory'];
		if (options.files) { properties.push('openFile'); }
		if (options.folders) { properties.push('openDirectory'); }
		if (options.multiple) { properties.push('multiSelections'); }
		const dialogOptions: OpenDialogOptions = {
			title: options.title,
			defaultPath: options.defaultPath,
			buttonLabel: options.buttonLabel,
			filters: options.filters,
			properties
		};
		const window = BrowserWindow.fromWebContents(event.sender);
		const result = window ? await dialog.showOpenDialog(window, dialogOptions) : await dialog.showOpenDialog(dialogOptions);
		return result.canceled || result.filePaths.length === 0 ? undefined : result.filePaths;
	});

	ipcMain.handle('perrycode:showSaveDialog', async (event, options: IHostSaveDialogOptions) => {
		const dialogOptions: SaveDialogOptions = {
			title: options.title,
			defaultPath: options.defaultPath,
			buttonLabel: options.buttonLabel,
			filters: options.filters,
			properties: ['createDirectory', 'showOverwriteConfirmation']
		};
		const window = BrowserWindow.fromWebContents(event.sender);
		const result = window ? await dialog.showSaveDialog(window, dialogOptions) : await dialog.showSaveDialog(dialogOptions);
		return result.canceled || !result.filePath ? undefined : result.filePath;
	});
}
