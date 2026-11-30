/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

/** There are no custom editors without extensions; `instanceof CustomEditorInput` is never true. */
export class CustomEditorInput {
	readonly navigation: undefined;
	private constructor() { }
}
