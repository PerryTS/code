/*---------------------------------------------------------------------------------------------
 *  Services that connect the workbench to the PerryCode host (see common/host.ts).
 *--------------------------------------------------------------------------------------------*/

import { URI } from '../../vs/base/common/uri.js';
import { IOpenDialogOptions, IPickAndOpenOptions, ISaveDialogOptions } from '../../vs/platform/dialogs/common/dialogs.js';
import { IWorkspaceContextService } from '../../vs/platform/workspace/common/workspace.js';
import { AbstractFileDialogService } from '../../vs/workbench/services/dialogs/browser/abstractFileDialogService.js';
import { IWorkbenchEnvironmentService } from '../../vs/workbench/services/environment/common/environmentService.js';
import { AbstractPathService } from '../../vs/workbench/services/path/common/pathService.js';
import { IRemoteAgentService } from '../../vs/workbench/services/remote/common/remoteAgentService.js';
import { IStorageService, StorageScope } from '../../vs/platform/storage/common/storage.js';
import { WorkbenchState } from '../../vs/platform/workspace/common/workspace.js';
import { IWorkbenchContribution } from '../../vs/workbench/common/contributions.js';
import { ViewContainerLocation } from '../../vs/workbench/common/views.js';
import { IPaneCompositePartService } from '../../vs/workbench/services/panecomposite/browser/panecomposite.js';
import { getHost } from '../common/host.js';

/**
 * Open / save dialogs rendered by the workbench itself (upstream's "simple file dialog",
 * a quick pick over the file service). No native dialog, no File System Access API.
 */
export class SimpleFileDialogService extends AbstractFileDialogService {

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
