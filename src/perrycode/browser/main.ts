/*---------------------------------------------------------------------------------------------
 *  PerryCode renderer entry point.
 *
 *  A lean counterpart of upstream's vs/workbench/browser/web.main.ts: same workbench, but no
 *  remote agent, no settings sync, no IndexedDB requirement and no extension host.
 *--------------------------------------------------------------------------------------------*/

import './bootstrap.js';
import '../workbench.main.js';
import './services.js';
// Feature modules come last: their registrations win over the "not available" services.
import 'perrycode:features/workbench';

import { domContentLoaded } from '../../vs/base/browser/dom.js';
import { mainWindow } from '../../vs/base/browser/window.js';
import { onUnexpectedError } from '../../vs/base/common/errors.js';
import { Schemas } from '../../vs/base/common/network.js';
import { toLocalISOString } from '../../vs/base/common/date.js';
import { URI } from '../../vs/base/common/uri.js';
import { IFileService } from '../../vs/platform/files/common/files.js';
import { FileService } from '../../vs/platform/files/common/fileService.js';
import { InMemoryFileSystemProvider } from '../../vs/platform/files/common/inMemoryFilesystemProvider.js';
import { ServiceCollection } from '../../vs/platform/instantiation/common/serviceCollection.js';
import { BufferLogger } from '../../vs/platform/log/common/bufferLog.js';
import { FileLoggerService } from '../../vs/platform/log/common/fileLog.js';
import { ConsoleLogger, getLogLevel, ILoggerService, ILogService } from '../../vs/platform/log/common/log.js';
import { LogService } from '../../vs/platform/log/common/logService.js';
import { IPolicyService, NullPolicyService } from '../../vs/platform/policy/common/policy.js';
import product from '../../vs/platform/product/common/product.js';
import { IProductService } from '../../vs/platform/product/common/productService.js';
import { IStorageService } from '../../vs/platform/storage/common/storage.js';
import { IUriIdentityService } from '../../vs/platform/uriIdentity/common/uriIdentity.js';
import { UriIdentityService } from '../../vs/platform/uriIdentity/common/uriIdentityService.js';
import { BrowserUserDataProfilesService } from '../../vs/platform/userDataProfile/browser/userDataProfile.js';
import { IUserDataProfilesService } from '../../vs/platform/userDataProfile/common/userDataProfile.js';
import { IAnyWorkspaceIdentifier, IWorkspaceContextService, UNKNOWN_EMPTY_WINDOW_WORKSPACE } from '../../vs/platform/workspace/common/workspace.js';
import { ICanonicalUriService } from '../../vs/platform/workspace/common/canonicalUri.js';
import { IWorkspaceTrustEnablementService, IWorkspaceTrustManagementService } from '../../vs/platform/workspace/common/workspaceTrust.js';
import { getSingleFolderWorkspaceIdentifier } from '../../vs/platform/workspaces/common/workspaceIdentifier.js';
import { IWorkbenchConstructionOptions, IWorkspace, IWorkspaceProvider } from '../../vs/workbench/browser/web.api.js';
import { BrowserWindow } from '../../vs/workbench/browser/window.js';
import { Workbench } from '../../vs/workbench/browser/workbench.js';
import { WorkspaceService } from '../../vs/workbench/services/configuration/browser/configurationService.js';
import { IWorkbenchConfigurationService } from '../../vs/workbench/services/configuration/common/configuration.js';
import { ConfigurationCache } from '../../vs/workbench/services/configuration/common/configurationCache.js';
import { BrowserWorkbenchEnvironmentService, IBrowserWorkbenchEnvironmentService } from '../../vs/workbench/services/environment/browser/environmentService.js';
import { windowLogGroup, windowLogId } from '../../vs/workbench/services/log/common/logConstants.js';
import { IRemoteAgentService } from '../../vs/workbench/services/remote/common/remoteAgentService.js';
import { IRemoteAuthorityResolverService } from '../../vs/platform/remote/common/remoteAuthorityResolver.js';
import { RemoteAuthorityResolverService } from '../../vs/platform/remote/browser/remoteAuthorityResolverService.js';
import { BrowserStorageService } from '../../vs/workbench/services/storage/browser/storageService.js';
import { IUserDataProfileService } from '../../vs/workbench/services/userDataProfile/common/userDataProfile.js';
import { UserDataProfileService } from '../../vs/workbench/services/userDataProfile/common/userDataProfileService.js';
import { CanonicalUriService } from '../../vs/workbench/services/workspaces/common/canonicalUriService.js';
import { WorkspaceTrustEnablementService, WorkspaceTrustManagementService } from '../../vs/workbench/services/workspaces/common/workspaceTrust.js';
import { getHost, IPerryCodeHost } from '../common/host.js';
import { HostFileSystemProvider } from './hostFileSystemProvider.js';
import { applyTitleBarInset } from './hostIntegration.js';
import { NullRemoteAgentService } from './nullServices.js';
import { ITelemetryService } from '../../vs/platform/telemetry/common/telemetry.js';
import { NullTelemetryService } from '../../vs/platform/telemetry/common/telemetryUtils.js';
import { IUserDataInitializationService, UserDataInitializationService } from '../../vs/workbench/services/userData/browser/userDataInit.js';
import { populateDemoWorkspace } from './demoWorkspace.js';
import { _util } from '../../vs/platform/instantiation/common/instantiation.js';
import { getSingletonServiceDescriptors } from '../../vs/platform/instantiation/common/extensions.js';

const FOLDER_QUERY = 'folder';

/**
 * PerryCode looks and behaves like classic desktop VS Code out of the box; every one of these is
 * an ordinary setting the user can change.
 */
const CLASSIC_DEFAULTS: Record<string, unknown> = {
	// No floating cards, rounded panes and pill tabs (upstream's "Modern UI", on by default in 1.148).
	'workbench.experimental.modernUI': false,
	// Dark Modern / Light Modern instead of the 2026 themes.
	'workbench.colorTheme': 'Dark Modern',
	'workbench.preferredDarkColorTheme': 'Dark Modern',
	'workbench.preferredLightColorTheme': 'Light Modern',
	// File, Edit, Selection, View, Go, Help in the title bar instead of a hamburger button.
	'window.menuBarVisibility': 'classic',
	// The web workbench defaults to auto save; behave like desktop VS Code instead.
	'files.autoSave': 'off',
};

/** Opening a folder is a page reload with `?folder=<path>`: one window, one workspace. */
class WorkspaceProvider implements IWorkspaceProvider {

	readonly trusted = true;
	readonly workspace: IWorkspace;

	constructor(private readonly host: IPerryCodeHost | undefined) {
		const query = new URL(mainWindow.location.href).searchParams;
		const folder = query.get(FOLDER_QUERY) ?? (query.has('empty') ? undefined : host?.initialFolder ?? (host ? undefined : '/workspace'));
		this.workspace = folder ? { folderUri: URI.file(folder) } : undefined;
	}

	async open(workspace: IWorkspace, options?: { reuse?: boolean }): Promise<boolean> {
		if (workspace && !('folderUri' in workspace && workspace.folderUri.scheme === Schemas.file)) {
			return false; // multi-root workspaces and non-file folders are not supported
		}
		const folder = workspace ? workspace.folderUri.fsPath : undefined;

		// Same window: reload it on the other folder (or empty).
		if (options?.reuse) {
			mainWindow.location.href = WorkspaceProvider.urlFor(folder);
			return true;
		}

		// New window: through the host; in a plain browser, a new tab.
		const windows = this.host?.windows;
		if (windows) {
			await windows.openWindow(folder);
			return true;
		}
		return !!mainWindow.open(WorkspaceProvider.urlFor(folder), '_blank');
	}

	private static urlFor(folder: string | undefined): string {
		const url = new URL(mainWindow.location.href);
		url.search = '';
		if (folder) {
			url.searchParams.set(FOLDER_QUERY, folder);
		} else {
			url.searchParams.set('empty', '1');
		}
		return url.toString();
	}
}

async function main(): Promise<void> {
	performance.mark('code/didLoadWorkbenchMain');
	const host = getHost();
	const serviceCollection = new ServiceCollection();

	const workspaceProvider = new WorkspaceProvider(host);
	const workspace: IAnyWorkspaceIdentifier = workspaceProvider.workspace && 'folderUri' in workspaceProvider.workspace
		? getSingleFolderWorkspaceIdentifier(workspaceProvider.workspace.folderUri)
		: UNKNOWN_EMPTY_WINDOW_WORKSPACE;

	const options: IWorkbenchConstructionOptions = {
		workspaceProvider,
		// PerryCode has no extension host, so there is nothing a workspace could run.
		enableWorkspaceTrust: false,
		configurationDefaults: CLASSIC_DEFAULTS,
	};

	// Product
	const productService: IProductService = { _serviceBrand: undefined, ...product };
	serviceCollection.set(IProductService, productService);

	// Environment
	const logsPath = URI.file(toLocalISOString(new Date()).replace(/-|:|\.\d+Z$/g, '')).with({ scheme: 'vscode-log' });
	const environmentService = new BrowserWorkbenchEnvironmentService(workspace.id, logsPath, options, productService);
	serviceCollection.set(IBrowserWorkbenchEnvironmentService, environmentService);

	// Files
	const fileLogger = new BufferLogger();
	const fileService = new FileService(fileLogger);
	serviceCollection.set(IFileService, fileService);

	// Log
	const loggerService = new FileLoggerService(getLogLevel(environmentService), logsPath, fileService);
	serviceCollection.set(ILoggerService, loggerService);
	const logger = loggerService.createLogger(environmentService.logFile, { id: windowLogId, name: windowLogGroup.name, group: windowLogGroup });
	const logService = new LogService(logger, [new ConsoleLogger(loggerService.getLogLevel())]);
	serviceCollection.set(ILogService, logService);
	fileLogger.logger = logService;

	// File system providers: logs and scratch live in memory, everything else on disk
	// through the host bridge. Without a host (plain browser) everything is in memory.
	fileService.registerProvider(logsPath.scheme, new InMemoryFileSystemProvider());
	fileService.registerProvider(Schemas.tmp, new InMemoryFileSystemProvider());
	if (host) {
		const caseSensitive = host.platform === 'linux';
		fileService.registerProvider(Schemas.file, new HostFileSystemProvider(host.fs, Schemas.file, '', caseSensitive));
		fileService.registerProvider(Schemas.vscodeUserData, new HostFileSystemProvider(host.fs, Schemas.vscodeUserData, host.userDataDir, caseSensitive));
	} else {
		const memory = new InMemoryFileSystemProvider();
		fileService.registerProvider(Schemas.file, memory);
		fileService.registerProvider(Schemas.vscodeUserData, new InMemoryFileSystemProvider());
		await populateDemoWorkspace(fileService);
	}

	// Telemetry: none, ever
	serviceCollection.set(ITelemetryService, NullTelemetryService);
	serviceCollection.set(IUserDataInitializationService, new UserDataInitializationService([]));

	// Remote: none
	const remoteAuthorityResolverService = new RemoteAuthorityResolverService(true, undefined, undefined, undefined, productService, logService);
	serviceCollection.set(IRemoteAuthorityResolverService, remoteAuthorityResolverService);
	const remoteAgentService = new NullRemoteAgentService();
	serviceCollection.set(IRemoteAgentService, remoteAgentService);

	// URI identity
	const uriIdentityService = new UriIdentityService(fileService);
	serviceCollection.set(IUriIdentityService, uriIdentityService);

	// Profiles: only the default profile
	const userDataProfilesService = new BrowserUserDataProfilesService(environmentService, fileService, uriIdentityService, logService);
	serviceCollection.set(IUserDataProfilesService, userDataProfilesService);
	const userDataProfileService = new UserDataProfileService(userDataProfilesService.defaultProfile);
	serviceCollection.set(IUserDataProfileService, userDataProfileService);

	// Policy: none
	const policyService = new NullPolicyService();
	serviceCollection.set(IPolicyService, policyService);

	// Configuration + storage
	const configurationCache = new ConfigurationCache([Schemas.file, Schemas.vscodeUserData, Schemas.tmp], environmentService, fileService);
	const configurationService = new WorkspaceService({ remoteAuthority: undefined, configurationCache }, environmentService, userDataProfileService, userDataProfilesService, fileService, remoteAgentService, uriIdentityService, logService, policyService);
	const storageService = new BrowserStorageService(workspace, userDataProfileService, logService);
	await Promise.all([
		configurationService.initialize(workspace).catch(error => { onUnexpectedError(error); logService.error(error); }),
		storageService.initialize().catch(error => { onUnexpectedError(error); logService.error(error); })
	]);
	serviceCollection.set(IWorkspaceContextService, configurationService);
	serviceCollection.set(IWorkbenchConfigurationService, configurationService);
	serviceCollection.set(IStorageService, storageService);

	// Workspace trust (disabled, but the services are part of the workbench contract)
	const canonicalUriService = new CanonicalUriService();
	serviceCollection.set(ICanonicalUriService, canonicalUriService);
	const workspaceTrustEnablementService = new WorkspaceTrustEnablementService(configurationService, environmentService);
	serviceCollection.set(IWorkspaceTrustEnablementService, workspaceTrustEnablementService);
	const workspaceTrustManagementService = new WorkspaceTrustManagementService(configurationService, remoteAuthorityResolverService, storageService, uriIdentityService, environmentService, configurationService, workspaceTrustEnablementService, fileService, canonicalUriService, logService);
	serviceCollection.set(IWorkspaceTrustManagementService, workspaceTrustManagementService);
	configurationService.updateWorkspaceTrust(workspaceTrustManagementService.isWorkspaceTrusted());

	// Diagnostics: service ids that are declared by bundled code but have no implementation.
	(globalThis as { perrycodeMissingServices?: () => string[] }).perrycodeMissingServices = () => {
		const registered = new Set<string>(getSingletonServiceDescriptors().map(([id]) => String(id)));
		const missing: string[] = [];
		for (const [name, id] of _util.serviceIds) {
			if (!registered.has(name) && !serviceCollection.has(id)) {
				missing.push(name);
			}
		}
		return missing.sort();
	};

	await domContentLoaded(mainWindow);
	applyTitleBarInset();

	const workbench = new Workbench(mainWindow.document.body, undefined, serviceCollection, logService);
	workbench.onWillShutdown(() => storageService.close());
	const instantiationService = workbench.startup();
	instantiationService.createInstance(BrowserWindow);

	(globalThis as { perrycodeReady?: boolean }).perrycodeReady = true;
}

main().catch(error => {
	console.error('[perrycode] startup failed', error);
	const pre = document.createElement('pre');
	pre.style.cssText = 'color:#f48771;padding:16px;white-space:pre-wrap;font:12px monospace';
	pre.textContent = `PerryCode failed to start\n\n${error?.stack ?? error}`;
	document.body.appendChild(pre);
});
