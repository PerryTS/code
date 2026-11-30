/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

/** Chat context pickers are not part of PerryCode; kept as an inert workbench contribution. */
export class MarkerChatContextContribution {
	static readonly ID = 'perrycode.removed.MarkerChatContextContribution';
}
