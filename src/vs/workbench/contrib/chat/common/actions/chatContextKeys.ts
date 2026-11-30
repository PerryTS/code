/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { RawContextKey } from '../../../../../platform/contextkey/common/contextkey.js';

/** The keys kept code (terminal menus, accessibility help) reads; chat is never enabled. */
export namespace ChatContextKeys {
	export const enabled = new RawContextKey<boolean>('chatIsEnabled', false);
	export const speechToTextConfigured = new RawContextKey<boolean>('chatSpeechToTextConfigured', false);
}
