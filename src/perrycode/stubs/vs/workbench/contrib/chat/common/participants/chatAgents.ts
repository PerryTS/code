/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../../platform/instantiation/common/instantiation.js';
import { ChatAgentLocation } from '../constants.js';

export interface IChatAgentService {
	readonly _serviceBrand: undefined;
	getDefaultAgent(location: ChatAgentLocation): undefined;
}

export const IChatAgentService = createDecorator<IChatAgentService>('chatAgentService');
