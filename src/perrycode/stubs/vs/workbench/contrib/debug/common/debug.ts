/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

export const REPL_VIEW_ID = 'workbench.panel.repl.view';

export interface IDebugService {
	readonly _serviceBrand: undefined;
	getModel(): { getSessions(includeInactive?: boolean): { hasSeparateRepl(): boolean; getLabel(): string }[] };
	focusStackFrame(...args: unknown[]): Promise<void>;
}

export const IDebugService = createDecorator<IDebugService>('debugService');
