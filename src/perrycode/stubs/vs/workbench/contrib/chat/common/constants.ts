/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

export enum ChatAgentLocation {
	Chat = 'panel',
	Terminal = 'terminal',
	Notebook = 'notebook',
	EditorInline = 'editor'
}
