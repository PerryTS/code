/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { IAction } from '../../../../base/common/actions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

export interface ICodexAccountService {
	readonly _serviceBrand: undefined;
}

export const ICodexAccountService = createDecorator<ICodexAccountService>('codexAccountService');

export function shouldShowCodexAccount(..._args: unknown[]): boolean {
	return false;
}

export function createCodexAccountMenuActions(..._args: unknown[]): IAction[] {
	return [];
}
