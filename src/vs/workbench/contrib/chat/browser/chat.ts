/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

export interface IChatWidgetService {
	readonly _serviceBrand: undefined;
	readonly lastFocusedWidget: undefined;
	getWidgetsByLocations(location: unknown): readonly never[];
	revealWidget(): Promise<undefined>;
}

export const IChatWidgetService = createDecorator<IChatWidgetService>('chatWidgetService');

export interface IQuickChatService {
	readonly _serviceBrand: undefined;
	readonly enabled: boolean;
	toggle(): void;
}

export const IQuickChatService = createDecorator<IQuickChatService>('quickChatService');

/** Never instantiated: `lastFocusedWidget` is always undefined. */
export class ChatOutline {
	constructor(..._args: unknown[]) { }
	dispose(): void { }
}
