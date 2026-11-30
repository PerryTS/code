/*---------------------------------------------------------------------------------------------
 *  Feature terminal: upstream's integrated terminal (contrib/terminal) with a selection of its
 *  terminalContrib parts, xterm.js imported statically, and a backend over the host's PTYs.
 *
 *  Left out: shell integration injection (and what builds on it: suggest, quick fixes, sticky
 *  scroll, command guide), chat/agent parts, voice, persistence/revival of sessions.
 *--------------------------------------------------------------------------------------------*/

// xterm.js and its addons: upstream loads them with importAMDNodeModule at run time.
import * as xterm from '../../vendor/xterm/xterm.mjs';
import * as clipboardAddon from '../../vendor/xterm/addon-clipboard.mjs';
import * as progressAddon from '../../vendor/xterm/addon-progress.mjs';
import * as searchAddon from '../../vendor/xterm/addon-search.mjs';
import * as serializeAddon from '../../vendor/xterm/addon-serialize.mjs';
import * as unicode11Addon from '../../vendor/xterm/addon-unicode11.mjs';
import * as webglAddon from '../../vendor/xterm/addon-webgl.mjs';
// The stub's registry (src/perrycode/stubs/vs/amdX.ts); it is loaded as vs/amdX.
import { registerStaticNodeModule } from '../../../vs/amdX.js';

import { Event } from '../../../vs/base/common/event.js';
import { Disposable, toDisposable } from '../../../vs/base/common/lifecycle.js';
import { ITunnelService } from '../../../vs/platform/tunnel/common/tunnel.js';
import { InstantiationType, registerSingleton } from '../../../vs/platform/instantiation/common/extensions.js';
import { registerWorkbenchContribution2, WorkbenchPhase } from '../../../vs/workbench/common/contributions.js';
import { IChatContextPickService } from '../../../vs/workbench/contrib/chat/browser/attachments/chatContextPickService.js';
import { ITimerService } from '../../../vs/workbench/services/timer/browser/timerService.js';
import { ITerminalChatService } from '../../../vs/workbench/contrib/terminal/browser/terminal.js';
import { ITerminalProfileResolverService } from '../../../vs/workbench/contrib/terminal/common/terminal.js';
import { ElectronTerminalProfileResolverService } from '../../../vs/workbench/contrib/terminal/electron-browser/terminalProfileResolverService.js';
import { PerryTerminalBackendContribution } from './backend.js';

import '../../../vs/workbench/contrib/terminal/browser/terminal.contribution.js';
import '../../../vs/workbench/contrib/terminal/common/environmentVariable.contribution.js';
import '../../../vs/workbench/contrib/terminal/common/terminalExtensionPoints.contribution.js';
import '../../../vs/workbench/contrib/terminal/browser/terminalView.js';
import '../../../vs/workbench/contrib/terminalContrib/accessibility/browser/terminal.accessibility.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/clipboard/browser/terminal.clipboard.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/developer/browser/terminal.developer.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/environmentChanges/browser/terminal.environmentChanges.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/find/browser/terminal.find.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/history/browser/terminal.history.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/links/browser/terminal.links.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/quickAccess/browser/terminal.quickAccess.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/resizeDimensionsOverlay/browser/terminal.resizeDimensionsOverlay.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/sendSequence/browser/terminal.sendSequence.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/sendSignal/browser/terminal.sendSignal.contribution.js';
import '../../../vs/workbench/contrib/terminalContrib/zoom/browser/terminal.zoom.contribution.js';

registerStaticNodeModule('@xterm/xterm', 'lib/xterm.js', xterm);
registerStaticNodeModule('@xterm/addon-clipboard', 'lib/addon-clipboard.js', clipboardAddon);
registerStaticNodeModule('@xterm/addon-progress', 'lib/addon-progress.js', progressAddon);
registerStaticNodeModule('@xterm/addon-search', 'lib/addon-search.js', searchAddon);
registerStaticNodeModule('@xterm/addon-serialize', 'lib/addon-serialize.js', serializeAddon);
registerStaticNodeModule('@xterm/addon-unicode11', 'lib/addon-unicode11.js', unicode11Addon);
registerStaticNodeModule('@xterm/addon-webgl', 'lib/addon-webgl.js', webglAddon);

// Services kept terminal code injects that PerryCode has no real one for (stubs explain why).
class NoTimerService implements ITimerService {
	declare readonly _serviceBrand: undefined;
	setPerformanceMarks(): void { }
}
class NoChatContextPickService implements IChatContextPickService {
	declare readonly _serviceBrand: undefined;
	registerChatContextItem() { return toDisposable(() => { }); }
}
/** Terminals started by chat agents (terminalContrib/chat): none here. */
class NoTerminalChatService implements Partial<ITerminalChatService> {
	declare readonly _serviceBrand: undefined;
	readonly onDidRegisterTerminalInstanceWithToolSession = Event.None;
	getToolSessionTerminalInstances() { return []; }
	registerTerminalInstanceWithToolSession() { }
	registerOutputSource() { return Disposable.None; }
	registerAhpCommandSource() { return Disposable.None; }
}
/** Port forwarding needs a remote; links to localhost open directly. */
class NoTunnelService implements Partial<ITunnelService> {
	declare readonly _serviceBrand: undefined;
	canTunnel() { return false; }
}
registerSingleton(ITerminalChatService, NoTerminalChatService as unknown as new () => ITerminalChatService, InstantiationType.Delayed);
registerSingleton(ITunnelService, NoTunnelService as unknown as new () => ITunnelService, InstantiationType.Delayed);
registerSingleton(ITimerService, NoTimerService, InstantiationType.Delayed);
registerSingleton(IChatContextPickService, NoChatContextPickService, InstantiationType.Delayed);

registerSingleton(ITerminalProfileResolverService, ElectronTerminalProfileResolverService, InstantiationType.Delayed);
registerWorkbenchContribution2(PerryTerminalBackendContribution.ID, PerryTerminalBackendContribution, WorkbenchPhase.BlockStartup);
