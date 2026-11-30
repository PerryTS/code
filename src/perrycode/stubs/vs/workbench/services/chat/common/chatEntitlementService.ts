/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../../../base/common/event.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

export interface IChatSentiment {
	readonly hidden: boolean;
	readonly disabled: boolean;
}

export interface IChatEntitlementService {
	readonly _serviceBrand: undefined;
	readonly onDidChangeSentiment: Event<void>;
	readonly onDidChangeEntitlement: Event<void>;
	readonly sentiment: IChatSentiment;
	readonly sku: string | undefined;
	readonly copilotTrackingId: string | undefined;
	readonly organisations: string[] | undefined;
}

export const IChatEntitlementService = createDecorator<IChatEntitlementService>('chatEntitlementService');
