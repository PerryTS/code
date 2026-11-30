/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { IDisposable } from '../../../../../base/common/lifecycle.js';
import { createDecorator } from '../../../../../platform/instantiation/common/instantiation.js';

export interface IChatContextPickService {
	readonly _serviceBrand: undefined;
	registerChatContextItem(item: unknown): IDisposable;
}

export const IChatContextPickService = createDecorator<IChatContextPickService>('IContextPickService');
