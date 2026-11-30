/*---------------------------------------------------------------------------------------------
 *  PerryCode: curated workbench module list.
 *
 *  This replaces upstream's workbench.common.main.ts + workbench.web.main.ts. Everything that
 *  needs an extension host, a remote, a second process, WebAssembly or dynamic code loading is
 *  left out. Keep this list explicit: what is not imported here is not in the product.
 *--------------------------------------------------------------------------------------------*/

//#region --- editor

import '../vs/editor/editor.all.js';

//#endregion

//#region --- workbench core

import '../vs/workbench/browser/workbench.contribution.js';
import '../vs/workbench/browser/workbench.zenMode.contribution.js';

import '../vs/workbench/browser/actions/textInputActions.js';
import '../vs/workbench/browser/actions/helpActions.js';
import '../vs/workbench/browser/actions/layoutActions.js';
import '../vs/workbench/browser/actions/listCommands.js';
import '../vs/workbench/browser/actions/navigationActions.js';
import '../vs/workbench/browser/actions/windowActions.js';
import '../vs/workbench/browser/actions/workspaceActions.js';
import '../vs/workbench/browser/actions/workspaceCommands.js';
import '../vs/workbench/browser/actions/quickAccessActions.js';
import '../vs/workbench/browser/actions/widgetNavigationCommands.js';

import '../vs/workbench/browser/parts/editor/editor.contribution.js';
import '../vs/workbench/browser/parts/editor/diffEditor.workbench.contribution.js';
import '../vs/workbench/browser/parts/editor/editorParts.js';
import '../vs/workbench/browser/parts/paneCompositePartService.js';
import '../vs/workbench/browser/parts/banner/bannerPart.js';
import '../vs/workbench/browser/parts/statusbar/statusbarPart.js';
import '../vs/workbench/browser/parts/titlebar/menubar.contribution.js';
import '../vs/workbench/browser/parts/dialogs/dialog.web.contribution.js';

//#endregion

//#region --- services

import '../vs/platform/actions/common/actions.contribution.js';
import '../vs/platform/undoRedo/common/undoRedoService.js';
import '../vs/workbench/services/workspaces/common/editSessionIdentityService.js';
import '../vs/workbench/services/workspaces/common/workspaceFolderLocationService.js';
import '../vs/workbench/services/keybinding/common/keybindingEditing.js';
import '../vs/workbench/services/decorations/browser/decorationsService.js';
import '../vs/workbench/services/dialogs/common/dialogService.js';
import '../vs/workbench/services/progress/browser/progressService.js';
import '../vs/workbench/services/editor/browser/codeEditorService.js';
import '../vs/workbench/services/preferences/browser/preferencesService.js';
import '../vs/workbench/services/configuration/common/jsonEditingService.js';
import '../vs/workbench/services/textmodelResolver/common/textModelResolverService.js';
import '../vs/workbench/services/editor/browser/editorService.js';
import '../vs/workbench/services/editor/browser/editorResolverService.js';
import '../vs/workbench/services/history/browser/historyService.js';
import '../vs/workbench/services/activity/browser/activityService.js';
import '../vs/workbench/services/keybinding/browser/keybindingService.js';
import '../vs/workbench/services/untitled/common/untitledTextEditorService.js';
import '../vs/workbench/services/textresourceProperties/common/textResourcePropertiesService.js';
import '../vs/workbench/services/textfile/common/textEditorService.js';
import '../vs/workbench/services/language/common/languageService.js';
import '../vs/workbench/services/model/common/modelService.js';
import '../vs/workbench/services/commands/common/commandService.js';
import '../vs/workbench/services/themes/browser/workbenchThemeService.js';
import '../vs/workbench/services/label/common/labelService.js';
import '../vs/workbench/services/notification/common/notificationService.js';
import '../vs/workbench/services/workingCopy/common/workingCopyService.js';
import '../vs/workbench/services/workingCopy/common/workingCopyFileService.js';
import '../vs/workbench/services/workingCopy/common/workingCopyEditorService.js';
import '../vs/workbench/services/filesConfiguration/common/filesConfigurationService.js';
import '../vs/workbench/services/views/browser/viewDescriptorService.js';
import '../vs/workbench/services/views/browser/viewsService.js';
import '../vs/workbench/services/quickinput/browser/quickInputService.js';
import '../vs/platform/hover/browser/hoverService.js';
import '../vs/platform/userInteraction/browser/userInteractionServiceImpl.js';
import '../vs/workbench/services/outline/browser/outlineService.js';
import '../vs/editor/common/services/languageFeaturesService.js';
import '../vs/editor/common/services/semanticTokensStylingService.js';
import '../vs/editor/common/services/treeViewsDndService.js';
import '../vs/workbench/services/userActivity/common/userActivityService.js';
import '../vs/workbench/services/userActivity/browser/userActivityBrowser.js';
import '../vs/workbench/services/editor/browser/editorPaneService.js';
import '../vs/workbench/services/editor/common/customEditorLabelService.js';
import '../vs/workbench/services/log/common/defaultLogLevels.js';

// web flavoured services (no node, no native modules)
import '../vs/workbench/services/textfile/browser/browserTextFileService.js';
import '../vs/workbench/services/keybinding/browser/keyboardLayoutService.js';
import '../vs/workbench/services/workspaces/browser/workspacesService.js';
import '../vs/workbench/services/workspaces/browser/workspaceEditingService.js';
import '../vs/workbench/services/host/browser/browserHostService.js';
import '../vs/workbench/services/lifecycle/browser/lifecycleService.js';
import '../vs/workbench/services/clipboard/browser/clipboardService.js';
import '../vs/workbench/services/themes/browser/browserHostColorSchemeService.js';
import '../vs/workbench/services/workingCopy/browser/workingCopyBackupService.js';
import '../vs/workbench/services/files/browser/elevatedFileService.js';
import '../vs/workbench/services/workingCopy/browser/workingCopyHistoryService.js';
import '../vs/workbench/services/configurationResolver/browser/configurationResolverService.js';
import '../vs/workbench/services/auxiliaryWindow/browser/auxiliaryWindowService.js';

import { InstantiationType, registerSingleton } from '../vs/platform/instantiation/common/extensions.js';
import { ContextViewService } from '../vs/platform/contextview/browser/contextViewService.js';
import { IContextMenuService, IContextViewService } from '../vs/platform/contextview/browser/contextView.js';
import { ContextMenuService } from '../vs/platform/contextview/browser/contextMenuService.js';
import { IListService, ListService } from '../vs/platform/list/browser/listService.js';
import { MarkerDecorationsService } from '../vs/editor/common/services/markerDecorationsService.js';
import { IMarkerDecorationsService } from '../vs/editor/common/services/markerDecorations.js';
import { IMarkerService } from '../vs/platform/markers/common/markers.js';
import { MarkerService } from '../vs/platform/markers/common/markerService.js';
import { ContextKeyService } from '../vs/platform/contextkey/browser/contextKeyService.js';
import { IContextKeyService } from '../vs/platform/contextkey/common/contextkey.js';
import { ITextResourceConfigurationService } from '../vs/editor/common/services/textResourceConfiguration.js';
import { TextResourceConfigurationService } from '../vs/editor/common/services/textResourceConfigurationService.js';
import { OpenerService } from '../vs/editor/browser/services/openerService.js';
import { IOpenerService } from '../vs/platform/opener/common/opener.js';
import { IAccessibilityService } from '../vs/platform/accessibility/common/accessibility.js';
import { AccessibilityService } from '../vs/platform/accessibility/browser/accessibilityService.js';
import { ITitleService } from '../vs/workbench/services/title/browser/titleService.js';
import { BrowserTitleService } from '../vs/workbench/browser/parts/titlebar/titlebarPart.js';

registerSingleton(IContextViewService, ContextViewService, InstantiationType.Delayed);
registerSingleton(IContextMenuService, ContextMenuService, InstantiationType.Delayed);
registerSingleton(IListService, ListService, InstantiationType.Delayed);
registerSingleton(IMarkerDecorationsService, MarkerDecorationsService, InstantiationType.Delayed);
registerSingleton(IMarkerService, MarkerService, InstantiationType.Delayed);
registerSingleton(IContextKeyService, ContextKeyService, InstantiationType.Delayed);
registerSingleton(ITextResourceConfigurationService, TextResourceConfigurationService, InstantiationType.Delayed);
registerSingleton(IOpenerService, OpenerService, InstantiationType.Delayed);
registerSingleton(IAccessibilityService, AccessibilityService, InstantiationType.Delayed);
registerSingleton(ITitleService, BrowserTitleService, InstantiationType.Eager);

//#endregion

//#region --- contributions

// Preferences (settings + keybindings editors)
import '../vs/workbench/contrib/preferences/browser/preferences.contribution.js';
import '../vs/workbench/contrib/preferences/browser/keybindingsEditorContribution.js';
import '../vs/workbench/contrib/preferences/browser/preferencesSearch.js';

// Quick access (command palette, go to file, go to line)
import '../vs/workbench/contrib/quickaccess/browser/quickAccess.contribution.js';

// Explorer
import '../vs/workbench/contrib/files/browser/explorerViewlet.js';
import '../vs/workbench/contrib/files/browser/fileActions.contribution.js';
import '../vs/workbench/contrib/files/browser/files.contribution.js';

// Bulk edit (needed by rename / search replace)
import '../vs/workbench/contrib/bulkEdit/browser/bulkEditService.js';

// Search
import '../vs/workbench/contrib/search/browser/search.contribution.js';
import '../vs/workbench/contrib/search/browser/searchView.js';

// Sash
import '../vs/workbench/contrib/sash/browser/sash.contribution.js';

// Markers (problems panel)
import '../vs/workbench/contrib/markers/browser/markers.contribution.js';

// Output + logs
import '../vs/workbench/contrib/output/browser/output.contribution.js';
import '../vs/workbench/contrib/output/browser/outputView.js';
import '../vs/workbench/contrib/logs/common/logs.contribution.js';

// Code editor contributions
import '../vs/workbench/contrib/codeEditor/browser/codeEditor.contribution.js';

// Keybindings
import '../vs/workbench/contrib/keybindings/browser/keybindings.contribution.js';

// Snippets
import '../vs/workbench/contrib/snippets/browser/snippets.contribution.js';

// Folding
import '../vs/workbench/contrib/folding/browser/folding.contribution.js';

// Themes
import '../vs/workbench/contrib/themes/browser/themes.contribution.js';

// Welcome views (empty explorer "Open Folder")
import '../vs/workbench/contrib/welcomeViews/common/viewsWelcome.contribution.js';
import '../vs/workbench/contrib/welcomeViews/common/newFile.contribution.js';

// List
import '../vs/workbench/contrib/list/browser/list.contribution.js';

// Opener
import '../vs/workbench/contrib/opener/browser/opener.contribution.js';

//#endregion
