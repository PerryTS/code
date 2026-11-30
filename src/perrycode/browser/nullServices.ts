/*---------------------------------------------------------------------------------------------
 *  Explicit "not available" implementations for services whose real implementation needs an
 *  extension host, a remote, an account or a network backend. Kept as plain classes (no Proxy
 *  tricks) so the set of capabilities PerryCode does not have is visible in one place.
 *
 *  A class here implements the part of the upstream interface that kept code can reach.
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../vs/base/common/event.js';
import { Disposable, IDisposable } from '../../vs/base/common/lifecycle.js';
import { URI } from '../../vs/base/common/uri.js';
import { NullRenameSymbolTrackerService, IRenameSymbolTrackerService } from '../../vs/editor/browser/services/renameSymbolTrackerService.js';
import { ITreeSitterLibraryService } from '../../vs/editor/common/services/treeSitter/treeSitterLibraryService.js';
import { StandaloneTreeSitterLibraryService } from '../../vs/editor/standalone/browser/standaloneTreeSitterLibraryService.js';
import { IAccessibleViewService } from '../../vs/platform/accessibility/browser/accessibleView.js';
import { IDataChannelService, NullDataChannelService } from '../../vs/platform/dataChannel/common/dataChannel.js';
import { IDefaultAccountService } from '../../vs/platform/defaultAccount/common/defaultAccount.js';
import { IExtensionGalleryService, IExtensionManagementService } from '../../vs/platform/extensionManagement/common/extensionManagement.js';
import { IExtensionResourceLoaderService } from '../../vs/platform/extensionResourceLoader/common/extensionResourceLoader.js';
import { IFileService } from '../../vs/platform/files/common/files.js';
import { InstantiationType, registerSingleton } from '../../vs/platform/instantiation/common/extensions.js';
import { IManagedSettingsService, NullManagedSettingsService } from '../../vs/platform/policy/common/copilotManagedSettings.js';
import { ISecretStorageService } from '../../vs/platform/secrets/common/secrets.js';
import { State, IUpdateService } from '../../vs/platform/update/common/update.js';
import { IURLService } from '../../vs/platform/url/common/url.js';
import { IUserDataSyncEnablementService, IUserDataSyncService, SyncStatus } from '../../vs/platform/userDataSync/common/userDataSync.js';
import { IChatWidgetService, IQuickChatService } from '../../vs/workbench/contrib/chat/browser/chat.js';
import { IChatAgentService } from '../../vs/workbench/contrib/chat/common/participants/chatAgents.js';
import { IDebugService } from '../../vs/workbench/contrib/debug/common/debug.js';
import { IExtensionsWorkbenchService } from '../../vs/workbench/contrib/extensions/common/extensions.js';
import { IExternalUriOpenerService } from '../../vs/workbench/contrib/externalUriOpener/common/externalUriOpenerService.js';
import { INotebookEditorService } from '../../vs/workbench/contrib/notebook/browser/services/notebookEditorService.js';
import { INotebookEditorModelResolverService } from '../../vs/workbench/contrib/notebook/common/notebookEditorModelResolverService.js';
import { INotebookService } from '../../vs/workbench/contrib/notebook/common/notebookService.js';
import { ISCMService } from '../../vs/workbench/contrib/scm/common/scm.js';
import { ISpeechService } from '../../vs/workbench/contrib/speech/common/speechService.js';
import { ITerminalGroupService, ITerminalService } from '../../vs/workbench/contrib/terminal/browser/terminal.js';
import { ICodexAccountService } from '../../vs/workbench/services/agentHost/browser/codexAccountService.js';
import { IAiRelatedInformationService } from '../../vs/workbench/services/aiRelatedInformation/common/aiRelatedInformation.js';
import { IAiSettingsSearchService } from '../../vs/workbench/services/aiSettingsSearch/common/aiSettingsSearch.js';
import { IChatEntitlementService } from '../../vs/workbench/services/chat/common/chatEntitlementService.js';
import { IWorkbenchExtensionEnablementService } from '../../vs/workbench/services/extensionManagement/common/extensionManagement.js';
import { ILanguageDetectionService } from '../../vs/workbench/services/languageDetection/common/languageDetectionWorkerService.js';
import { IRemoteAgentService } from '../../vs/workbench/services/remote/common/remoteAgentService.js';
import { IUserDataSyncWorkbenchService } from '../../vs/workbench/services/userDataSync/common/userDataSync.js';

import { readBuiltinResource } from './builtinExtensions.js';

const unavailable = (what: string) => new Error(`${what} is not available in PerryCode`);

//#region remote

export class NullRemoteAgentService implements IRemoteAgentService {
	declare readonly _serviceBrand: undefined;
	getConnection() { return null; }
	async getEnvironment() { return null; }
	async getRawEnvironment() { return null; }
	async getExtensionHostExitInfo() { return null; }
	async getRoundTripTime() { return undefined; }
	async endConnection() { }
	async getDiagnosticInfo() { return undefined; }
	async updateTelemetryLevel() { }
	async logTelemetry() { }
	async flushTelemetry() { }
}

//#endregion

//#region extensions (there are none)

class NoExtensionGalleryService {
	declare readonly _serviceBrand: undefined;
	isEnabled() { return false; }
	async query() { throw unavailable('The extension gallery'); }
	async getExtensions() { return []; }
	async getManifest() { return null; }
	async getCompatibleExtension() { return null; }
	async getAllCompatibleVersions() { return []; }
	async isExtensionCompatible() { return false; }
}

class NoExtensionManagementService {
	declare readonly _serviceBrand: undefined;
	readonly onInstallExtension = Event.None;
	readonly onDidInstallExtensions = Event.None;
	readonly onUninstallExtension = Event.None;
	readonly onDidUninstallExtension = Event.None;
	readonly onDidUpdateExtensionMetadata = Event.None;
	readonly onDidChangeProfile = Event.None;
	readonly onProfileAwareDidInstallExtensions = Event.None;
	readonly onProfileAwareDidUninstallExtension = Event.None;
	readonly onProfileAwareDidUpdateExtensionMetadata = Event.None;
	async getInstalled() { return []; }
	async getExtensionsControlManifest() { return { malicious: [], deprecated: {}, search: [], autoUpdate: {} }; }
	async canInstall() { return false; }
	async installFromGallery() { throw unavailable('Installing extensions'); }
	async install() { throw unavailable('Installing extensions'); }
	async uninstall() { throw unavailable('Uninstalling extensions'); }
}

class NoExtensionEnablementService {
	declare readonly _serviceBrand: undefined;
	readonly onEnablementChanged = Event.None;
	getEnablementState() { return 0; }
	getEnablementStates() { return []; }
	getDependenciesEnablementStates() { return []; }
	canChangeEnablement() { return false; }
	canChangeWorkspaceEnablement() { return false; }
	isEnabled() { return false; }
	isEnabledEnablementState() { return false; }
	isDisabledGlobally() { return false; }
	async setEnablement() { return []; }
	async updateExtensionsEnablementsWhenWorkspaceTrustChanges() { }
}

class NoExtensionsWorkbenchService implements IExtensionsWorkbenchService {
	declare readonly _serviceBrand: undefined;
	async open() { }
	async openSearch() { }
}

/** Reads resources of the declarative built-ins that ship inside the app (themes, icons). */
class LocalExtensionResourceLoaderService implements IExtensionResourceLoaderService {
	declare readonly _serviceBrand: undefined;
	constructor(@IFileService private readonly fileService: IFileService) { }
	async readExtensionResource(uri: URI): Promise<string> {
		const builtin = readBuiltinResource(uri);
		if (builtin !== undefined) {
			return builtin;
		}
		return (await this.fileService.readFile(uri)).value.toString();
	}
	async supportsExtensionGalleryResources() { return false; }
	async isExtensionGalleryResource() { return false; }
	async getExtensionGalleryResourceURL() { return undefined; }
}

registerSingleton(IExtensionGalleryService, NoExtensionGalleryService as any, InstantiationType.Delayed);
registerSingleton(IExtensionManagementService, NoExtensionManagementService as any, InstantiationType.Delayed);
registerSingleton(IWorkbenchExtensionEnablementService, NoExtensionEnablementService as any, InstantiationType.Delayed);
registerSingleton(IExtensionsWorkbenchService, NoExtensionsWorkbenchService, InstantiationType.Delayed);
registerSingleton(IExtensionResourceLoaderService, LocalExtensionResourceLoaderService, InstantiationType.Delayed);

//#endregion

//#region accounts, sync, updates

class NoDefaultAccountService {
	declare readonly _serviceBrand: undefined;
	readonly onDidChangeDefaultAccount = Event.None;
	readonly onDidChangePolicyData = Event.None;
	readonly onDidChangeCopilotTokenInfo = Event.None;
	readonly onDidChangeManagedSettingsCompatibilityError = Event.None;
	readonly onDidChangeManagedSettingsFreshness = Event.None;
	readonly policyData = null;
	readonly currentDefaultAccount = null;
	readonly copilotTokenInfo = null;
	readonly managedSettingsFetchStatus = 'notFetched';
	readonly managedSettingsFetchedAt = null;
	readonly managedSettingsRawResponse = undefined;
	readonly managedSettingsCompatibilityError = null;
	readonly managedSettingsFreshness = { isStale: false };
	async getDefaultAccount() { return null; }
	getDefaultAccountAuthenticationProvider(): never { throw unavailable('Accounts'); }
	setDefaultAccountProvider() { }
	async refresh() { return null; }
	async signIn() { return null; }
	async signOut() { }
	resolveGitHubUrl() { return undefined; }
}

class NoUserDataSyncEnablementService {
	declare readonly _serviceBrand: undefined;
	readonly onDidChangeEnablement = Event.None;
	readonly onDidChangeResourceEnablement = Event.None;
	isEnabled() { return false; }
	canToggleEnablement() { return false; }
	setEnablement() { }
	isResourceEnabled() { return false; }
	setResourceEnablement() { }
	getResourceSyncStateVersion() { return undefined; }
	isResourceEnablementConfigured() { return false; }
}

class NoUserDataSyncService {
	declare readonly _serviceBrand: undefined;
	readonly status = SyncStatus.Uninitialized;
	readonly onDidChangeStatus = Event.None;
	readonly conflicts = [];
	readonly onDidChangeConflicts = Event.None;
	readonly onDidChangeLocal = Event.None;
	readonly onSyncErrors = Event.None;
	readonly lastSyncTime = undefined;
	readonly onDidChangeLastSyncTime = Event.None;
	readonly onDidResetRemote = Event.None;
	readonly onDidResetLocal = Event.None;
}

class NoUserDataSyncWorkbenchService {
	declare readonly _serviceBrand: undefined;
	readonly enabled = false;
	readonly authenticationProviders = [];
	readonly current = undefined;
	readonly accountStatus = 'unavailable';
	readonly onDidChangeAccountStatus = Event.None;
	readonly onDidTurnOnSync = Event.None;
}

class NoUpdateService {
	declare readonly _serviceBrand: undefined;
	readonly onStateChange = Event.None;
	readonly state = State.Uninitialized;
	async checkForUpdates() { }
	async downloadUpdate() { }
	async applyUpdate() { }
	async quitAndInstall() { }
	async isLatestVersion() { return undefined; }
	async _applySpecificUpdate() { }
	async setInternalOrg() { }
	async setEarlyStagingDefault() { }
}

/** Secrets are kept for the session only. */
class InMemorySecretStorageService {
	declare readonly _serviceBrand: undefined;
	readonly type = 'in-memory';
	readonly onDidChangeSecret = Event.None;
	private readonly values = new Map<string, string>();
	async get(key: string) { return this.values.get(key); }
	async set(key: string, value: string) { this.values.set(key, value); }
	async delete(key: string) { this.values.delete(key); }
	async keys() { return [...this.values.keys()]; }
}

class NoURLService {
	declare readonly _serviceBrand: undefined;
	create(options?: Partial<{ scheme: string; authority: string; path: string; query: string; fragment: string }>): URI {
		return URI.from({ scheme: 'perrycode', ...options });
	}
	async open() { return false; }
	registerHandler(): IDisposable { return Disposable.None; }
}

registerSingleton(IDefaultAccountService, NoDefaultAccountService as any, InstantiationType.Delayed);
registerSingleton(IUserDataSyncEnablementService, NoUserDataSyncEnablementService as any, InstantiationType.Delayed);
registerSingleton(IUserDataSyncService, NoUserDataSyncService as any, InstantiationType.Delayed);
registerSingleton(IUserDataSyncWorkbenchService, NoUserDataSyncWorkbenchService as any, InstantiationType.Delayed);
registerSingleton(IUpdateService, NoUpdateService as any, InstantiationType.Delayed);
registerSingleton(ISecretStorageService, InMemorySecretStorageService as any, InstantiationType.Delayed);
registerSingleton(IURLService, NoURLService as any, InstantiationType.Delayed);
registerSingleton(IManagedSettingsService, NullManagedSettingsService, InstantiationType.Delayed);
registerSingleton(IDataChannelService, NullDataChannelService, InstantiationType.Delayed);

//#endregion

//#region AI, chat, speech

class NoChatWidgetService implements IChatWidgetService {
	declare readonly _serviceBrand: undefined;
	readonly lastFocusedWidget = undefined;
	getWidgetsByLocations() { return []; }
	async revealWidget() { return undefined; }
}

class NoQuickChatService implements IQuickChatService {
	declare readonly _serviceBrand: undefined;
	readonly enabled = false;
	toggle() { }
}

class NoChatAgentService implements IChatAgentService {
	declare readonly _serviceBrand: undefined;
	getDefaultAgent() { return undefined; }
}

class NoChatEntitlementService implements IChatEntitlementService {
	declare readonly _serviceBrand: undefined;
	readonly onDidChangeSentiment = Event.None;
	readonly onDidChangeEntitlement = Event.None;
	readonly sentiment = { hidden: true, disabled: true };
	readonly sku = undefined;
	readonly copilotTrackingId = undefined;
	readonly organisations = undefined;
}

class NoCodexAccountService implements ICodexAccountService {
	declare readonly _serviceBrand: undefined;
}

class NoAiRelatedInformationService {
	declare readonly _serviceBrand: undefined;
	isEnabled() { return false; }
	async getRelatedInformation() { return []; }
	registerAiRelatedInformationProvider(): IDisposable { return Disposable.None; }
}

class NoAiSettingsSearchService {
	declare readonly _serviceBrand: undefined;
	readonly onProviderRegistered = Event.None;
	isEnabled() { return false; }
	startSearch() { }
	async getEmbeddingsResults() { return null; }
	async getLLMRankedResults() { return null; }
	registerSettingsSearchProvider(): IDisposable { return Disposable.None; }
	handleSearchResult() { }
}

class NoSpeechService {
	declare readonly _serviceBrand: undefined;
	readonly onDidChangeHasSpeechProvider = Event.None;
	readonly hasSpeechProvider = false;
	readonly onDidStartSpeechToTextSession = Event.None;
	readonly onDidEndSpeechToTextSession = Event.None;
	readonly hasActiveSpeechToTextSession = false;
	readonly onDidStartTextToSpeechSession = Event.None;
	readonly onDidEndTextToSpeechSession = Event.None;
	readonly hasActiveTextToSpeechSession = false;
	readonly onDidStartKeywordRecognition = Event.None;
	readonly onDidEndKeywordRecognition = Event.None;
	readonly hasActiveKeywordRecognition = false;
	registerSpeechProvider(): IDisposable { return Disposable.None; }
	registerVoiceLiveSessionProvider(): IDisposable { return Disposable.None; }
	async createVoiceLiveSession() { return undefined; }
	async createSpeechToTextSession(): Promise<never> { throw unavailable('Speech'); }
	async createTextToSpeechSession(): Promise<never> { throw unavailable('Speech'); }
	async recognizeKeyword(): Promise<never> { throw unavailable('Speech'); }
}

registerSingleton(IChatWidgetService, NoChatWidgetService, InstantiationType.Delayed);
registerSingleton(IQuickChatService, NoQuickChatService, InstantiationType.Delayed);
registerSingleton(IChatAgentService, NoChatAgentService, InstantiationType.Delayed);
registerSingleton(IChatEntitlementService, NoChatEntitlementService, InstantiationType.Delayed);
registerSingleton(ICodexAccountService, NoCodexAccountService, InstantiationType.Delayed);
registerSingleton(IAiRelatedInformationService, NoAiRelatedInformationService as any, InstantiationType.Delayed);
registerSingleton(IAiSettingsSearchService, NoAiSettingsSearchService as any, InstantiationType.Delayed);
registerSingleton(ISpeechService, NoSpeechService as any, InstantiationType.Delayed);

//#endregion

//#region notebooks, source control, debug, terminal

class NoNotebookEditorService {
	declare readonly _serviceBrand: undefined;
	readonly onDidAddNotebookEditor = Event.None;
	readonly onDidRemoveNotebookEditor = Event.None;
	retrieveWidget(): never { throw unavailable('Notebooks'); }
	retrieveExistingWidgetFromURI() { return undefined; }
	retrieveAllExistingWidgets() { return []; }
	addNotebookEditor() { }
	removeNotebookEditor() { }
	getNotebookEditor() { return undefined; }
	listNotebookEditors() { return []; }
	getNotebookForPossibleCell() { return undefined; }
	updateReplContextKey() { }
}

class NoNotebookService {
	declare readonly _serviceBrand: undefined;
	getContributedNotebookTypes() { return []; }
	getContributedNotebookType() { return undefined; }
	async canResolve() { return false; }
	getNotebookTextModel() { return undefined; }
	getNotebookTextModels() { return []; }
	listNotebookDocuments() { return []; }
	hasSupportedNotebooks() { return false; }
}

class NoNotebookEditorModelResolverService {
	declare readonly _serviceBrand: undefined;
	readonly onDidSaveNotebook = Event.None;
	readonly onDidChangeDirty = Event.None;
	readonly onWillFailWithConflict = Event.None;
	isDirty() { return false; }
	async resolve(): Promise<never> { throw unavailable('Notebooks'); }
}

class NoSCMService {
	declare readonly _serviceBrand: undefined;
	readonly onDidAddRepository = Event.None;
	readonly onDidRemoveRepository = Event.None;
	readonly repositories = [];
	readonly repositoryCount = 0;
	registerSCMProvider(): never { throw unavailable('Source control'); }
	getRepository() { return undefined; }
}

class NoDebugService implements IDebugService {
	declare readonly _serviceBrand: undefined;
	getModel() { return { getSessions: () => [] }; }
	async focusStackFrame() { }
}

class NoTerminalGroupService {
	declare readonly _serviceBrand: undefined;
	readonly instances = [];
	readonly groups = [];
	readonly activeGroup = undefined;
	readonly activeInstance = undefined;
	async showPanel() { }
}

class NoTerminalService {
	declare readonly _serviceBrand: undefined;
	readonly instances = [];
	readonly activeInstance = undefined;
	setActiveInstance() { }
}

registerSingleton(INotebookEditorService, NoNotebookEditorService as any, InstantiationType.Delayed);
registerSingleton(INotebookService, NoNotebookService as any, InstantiationType.Delayed);
registerSingleton(INotebookEditorModelResolverService, NoNotebookEditorModelResolverService as any, InstantiationType.Delayed);
registerSingleton(ISCMService, NoSCMService as any, InstantiationType.Delayed);
registerSingleton(IDebugService, NoDebugService, InstantiationType.Delayed);
registerSingleton(ITerminalGroupService, NoTerminalGroupService as any, InstantiationType.Delayed);
registerSingleton(ITerminalService, NoTerminalService as any, InstantiationType.Delayed);

//#endregion

//#region editor language features that need extensions

class NoLanguageDetectionService implements ILanguageDetectionService {
	declare readonly _serviceBrand: undefined;
	isEnabledForLanguage() { return false; }
	async detectLanguage() { return undefined; }
}

class NoExternalUriOpenerService {
	declare readonly _serviceBrand: undefined;
	registerExternalOpenerProvider(): IDisposable { return Disposable.None; }
	async getOpener() { return undefined; }
	async getLinkHandlers() { return []; }
}

class NoAccessibleViewService {
	declare readonly _serviceBrand: undefined;
	show() { }
	showLastProvider() { }
	showAccessibleViewHelp() { }
	next() { }
	previous() { }
	navigateToCodeBlock() { }
	goToSymbol() { }
	disableHint() { }
	getPosition() { return undefined; }
	setPosition() { }
	getLastPosition() { return undefined; }
	getOpenAriaHint() { return null; }
	getCodeBlockContext() { return undefined; }
	configureKeybindings() { }
	openHelpLink() { }
}

registerSingleton(ILanguageDetectionService, NoLanguageDetectionService, InstantiationType.Delayed);
registerSingleton(IExternalUriOpenerService, NoExternalUriOpenerService as any, InstantiationType.Delayed);
registerSingleton(IAccessibleViewService, NoAccessibleViewService as any, InstantiationType.Delayed);
registerSingleton(ITreeSitterLibraryService, StandaloneTreeSitterLibraryService, InstantiationType.Delayed);
registerSingleton(IRenameSymbolTrackerService, NullRenameSymbolTrackerService, InstantiationType.Delayed);

//#endregion
