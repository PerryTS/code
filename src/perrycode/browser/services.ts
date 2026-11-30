/*---------------------------------------------------------------------------------------------
 *  PerryCode service registrations. Imported after workbench.main.ts, so a registration here
 *  wins over an upstream registration of the same service.
 *--------------------------------------------------------------------------------------------*/

import './nullServices.js';

import { InstantiationType, registerSingleton } from '../../vs/platform/instantiation/common/extensions.js';
import { IAccessibilitySignalService, AccessibilitySignalService } from '../../vs/platform/accessibilitySignal/browser/accessibilitySignalService.js';
import { IWebWorkerService } from '../../vs/platform/webWorker/browser/webWorkerService.js';
import { InProcessWorkerService } from './inProcessWorkerService.js';
import { IExtensionService } from '../../vs/workbench/services/extensions/common/extensions.js';
import { DeclarativeExtensionService } from './builtinExtensions.js';
import { registerWorkbenchContribution2, WorkbenchPhase } from '../../vs/workbench/common/contributions.js';
import { MonarchTokenizationContribution } from '../languages/tokenization.js';
import { LanguageConfigurationFileHandler } from '../../vs/workbench/contrib/codeEditor/common/languageConfigurationExtensionPoint.js';
import '../../vs/workbench/api/common/configurationExtensionPoint.js';
import { ISearchService } from '../../vs/workbench/services/search/common/search.js';
import { PerryCodeSearchService } from './fileServiceSearch.js';
import { IFileDialogService } from '../../vs/platform/dialogs/common/dialogs.js';
import { IPathService } from '../../vs/workbench/services/path/common/pathService.js';
import { FirstRunExplorerContribution, HideAccountsContribution, HostPathService, SimpleFileDialogService } from './hostIntegration.js';

registerSingleton(IFileDialogService, SimpleFileDialogService, InstantiationType.Delayed);
registerSingleton(IPathService, HostPathService, InstantiationType.Delayed);
registerSingleton(IExtensionService, DeclarativeExtensionService, InstantiationType.Eager);
registerSingleton(IAccessibilitySignalService, AccessibilitySignalService, InstantiationType.Delayed);
registerSingleton(IWebWorkerService, InProcessWorkerService, InstantiationType.Delayed);
registerSingleton(ISearchService, PerryCodeSearchService, InstantiationType.Delayed);

// Language definitions (brackets, comments, indentation rules) and syntax highlighting
registerWorkbenchContribution2('perrycode.languageConfiguration', LanguageConfigurationFileHandler, WorkbenchPhase.BlockStartup);
registerWorkbenchContribution2(MonarchTokenizationContribution.ID, MonarchTokenizationContribution, WorkbenchPhase.BlockStartup);
registerWorkbenchContribution2(HideAccountsContribution.ID, HideAccountsContribution, WorkbenchPhase.BlockStartup);
registerWorkbenchContribution2(FirstRunExplorerContribution.ID, FirstRunExplorerContribution, WorkbenchPhase.AfterRestored);
