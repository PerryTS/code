/*---------------------------------------------------------------------------------------------
 *  Services that connect the workbench to the PerryCode host (see common/host.ts).
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../vs/base/common/lifecycle.js';
import { mainWindow } from '../../vs/base/browser/window.js';
import { Schemas } from '../../vs/base/common/network.js';
import { URI } from '../../vs/base/common/uri.js';
import { IOpenDialogOptions, IPickAndOpenOptions, ISaveDialogOptions } from '../../vs/platform/dialogs/common/dialogs.js';
import { ISimpleFileDialog } from '../../vs/workbench/services/dialogs/browser/simpleFileDialog.js';
import { IWorkspaceContextService } from '../../vs/platform/workspace/common/workspace.js';
import { AbstractFileDialogService } from '../../vs/workbench/services/dialogs/browser/abstractFileDialogService.js';
import { IWorkbenchEnvironmentService } from '../../vs/workbench/services/environment/common/environmentService.js';
import { AbstractPathService } from '../../vs/workbench/services/path/common/pathService.js';
import { IRemoteAgentService } from '../../vs/workbench/services/remote/common/remoteAgentService.js';
import { IStorageService, StorageScope, StorageTarget } from '../../vs/platform/storage/common/storage.js';
import { WorkbenchState } from '../../vs/platform/workspace/common/workspace.js';
import { IWorkbenchContribution } from '../../vs/workbench/common/contributions.js';
import { ViewContainerLocation } from '../../vs/workbench/common/views.js';
import { IPaneCompositePartService } from '../../vs/workbench/services/panecomposite/browser/panecomposite.js';
import { getHost, IHostDialogs } from '../common/host.js';

function labelOf(label: string | { readonly withoutMnemonic: string } | undefined): string | undefined {
	return typeof label === 'string' ? label.replace(/&&/g, '') : label?.withoutMnemonic;
}

function isLocal(options: { availableFileSystems?: readonly string[]; defaultUri?: URI }): boolean {
	return (!options.defaultUri || options.defaultUri.scheme === Schemas.file)
		&& (!options.availableFileSystems || options.availableFileSystems.includes(Schemas.file));
}

/** The host's native dialogs behind the interface of upstream's quick-pick dialog. */
class NativeFileDialog extends Disposable implements ISimpleFileDialog {

	constructor(private readonly dialogs: IHostDialogs) {
		super();
	}

	async showOpenDialog(options: IOpenDialogOptions): Promise<URI[] | undefined> {
		const paths = await this.dialogs.showOpenDialog({
			title: options.title,
			defaultPath: options.defaultUri?.fsPath,
			buttonLabel: labelOf(options.openLabel),
			filters: options.filters?.map(filter => ({ name: filter.name, extensions: filter.extensions })),
			files: options.canSelectFiles !== false,
			folders: !!options.canSelectFolders,
			multiple: !!options.canSelectMany
		});
		return paths?.map(path => URI.file(path));
	}

	async showSaveDialog(options: ISaveDialogOptions): Promise<URI | undefined> {
		const path = await this.dialogs.showSaveDialog({
			title: options.title,
			defaultPath: options.defaultUri?.fsPath,
			buttonLabel: labelOf(options.saveLabel),
			filters: options.filters?.map(filter => ({ name: filter.name, extensions: filter.extensions }))
		});
		return path ? URI.file(path) : undefined;
	}
}

/**
 * Open / save dialogs. With a host that has native dialogs, local files go through those (like
 * desktop VS Code; `files.simpleDialog.enable` still forces the workbench's own). Otherwise the
 * workbench renders upstream's "simple file dialog", a quick pick over the file service.
 * Both share upstream's flows (recently opened, open in window, save as).
 */
export class SimpleFileDialogService extends AbstractFileDialogService {

	protected override getSimpleFileDialog(): ISimpleFileDialog {
		const dialogs = getHost()?.dialogs;
		const workbenchDialog = super.getSimpleFileDialog();
		if (!dialogs) {
			return workbenchDialog;
		}
		const useNative = (options: IOpenDialogOptions | ISaveDialogOptions) => isLocal(options) && this.configurationService.getValue('files.simpleDialog.enable') !== true;
		const native = new NativeFileDialog(dialogs);
		return {
			showOpenDialog: options => useNative(options) ? native.showOpenDialog(options) : workbenchDialog.showOpenDialog(options),
			showSaveDialog: options => useNative(options) ? native.showSaveDialog(options) : workbenchDialog.showSaveDialog(options),
			dispose: () => { native.dispose(); workbenchDialog.dispose(); }
		};
	}

	async pickFileFolderAndOpen(options: IPickAndOpenOptions): Promise<void> {
		const schema = this.getFileSystemSchema(options);
		options.defaultUri ??= await this.defaultFilePath(schema);
		return this.pickFileFolderAndOpenSimplified(schema, options, false);
	}

	async pickFileAndOpen(options: IPickAndOpenOptions): Promise<void> {
		const schema = this.getFileSystemSchema(options);
		options.defaultUri ??= await this.defaultFilePath(schema);
		return this.pickFileAndOpenSimplified(schema, options, false);
	}

	async pickFolderAndOpen(options: IPickAndOpenOptions): Promise<void> {
		const schema = this.getFileSystemSchema(options);
		options.defaultUri ??= await this.defaultFolderPath(schema);
		return this.pickFolderAndOpenSimplified(schema, options);
	}

	async pickWorkspaceAndOpen(options: IPickAndOpenOptions): Promise<void> {
		const schema = this.getFileSystemSchema(options);
		options.defaultUri ??= await this.defaultWorkspacePath(schema);
		return this.pickWorkspaceAndOpenSimplified(schema, options);
	}

	async pickFileToSave(defaultUri: URI, availableFileSystems?: string[]): Promise<URI | undefined> {
		const schema = this.getFileSystemSchema({ defaultUri, availableFileSystems });
		return this.pickFileToSaveSimplified(schema, this.getPickFileToSaveDialogOptions(defaultUri, availableFileSystems));
	}

	async showSaveDialog(options: ISaveDialogOptions): Promise<URI | undefined> {
		return this.showSaveDialogSimplified(this.getFileSystemSchema(options), options);
	}

	async showOpenDialog(options: IOpenDialogOptions): Promise<URI[] | undefined> {
		return this.showOpenDialogSimplified(this.getFileSystemSchema(options), options);
	}
}

/** The user's home directory comes from the host; in a plain browser it is the demo root. */
export class HostPathService extends AbstractPathService {

	constructor(
		@IRemoteAgentService remoteAgentService: IRemoteAgentService,
		@IWorkbenchEnvironmentService environmentService: IWorkbenchEnvironmentService,
		@IWorkspaceContextService contextService: IWorkspaceContextService
	) {
		super(URI.file(getHost()?.homeDir ?? '/workspace'), remoteAgentService, environmentService, contextService);
	}
}

/**
 * A folder that is opened for the first time starts in the Explorer.
 *
 * The Explorer's views are registered a moment after the side bar is restored. Upstream
 * bridges that gap with the view container cache of the previous session; on the very first
 * open of a workspace there is no cache, the still empty Explorer is skipped and the next
 * container (Search) is shown. Later sessions restore the stored container as usual.
 */
export class FirstRunExplorerContribution implements IWorkbenchContribution {

	static readonly ID = 'perrycode.firstRunExplorer';

	constructor(
		@IStorageService storageService: IStorageService,
		@IWorkspaceContextService contextService: IWorkspaceContextService,
		@IPaneCompositePartService paneCompositeService: IPaneCompositePartService,
	) {
		if (storageService.isNew(StorageScope.WORKSPACE) && contextService.getWorkbenchState() !== WorkbenchState.EMPTY) {
			paneCompositeService.openPaneComposite('workbench.view.explorer', ViewContainerLocation.Sidebar, false);
		}
	}
}

/**
 * When the native frame keeps the left of the title bar for itself (macOS traffic lights over a
 * page-drawn title bar), keep the workbench's title bar content out of that space.
 */
export function applyTitleBarInset(): void {
	const inset = getHost()?.titleBarInsetLeft ?? 0;
	if (inset > 0) {
		const style = mainWindow.document.createElement('style');
		style.textContent = `.monaco-workbench:not(.fullscreen) .part.titlebar > .titlebar-container > .titlebar-left { padding-left: ${inset}px; }`;
		mainWindow.document.head.appendChild(style);
	}
}

/**
 * Accounts need an extension host and network services, so the Accounts button starts hidden.
 * It is a UI preference (storage, not a setting): set once, the user can still turn it back on.
 */
export class HideAccountsContribution implements IWorkbenchContribution {

	static readonly ID = 'perrycode.hideAccounts';
	private static readonly KEY = 'workbench.activity.showAccounts'; // AccountsActivityActionViewItem.ACCOUNTS_VISIBILITY_PREFERENCE_KEY

	constructor(@IStorageService storageService: IStorageService) {
		if (storageService.get(HideAccountsContribution.KEY, StorageScope.PROFILE) === undefined) {
			storageService.store(HideAccountsContribution.KEY, false, StorageScope.PROFILE, StorageTarget.USER);
		}
	}
}
