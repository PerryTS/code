/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { ResourceEdit } from '../../../../editor/browser/services/bulkEditService.js';

/** Notebook cell edits cannot occur: there are no notebooks. */
export class ResourceNotebookCellEdit extends ResourceEdit {
	static is(_candidate: unknown): boolean {
		return false;
	}
	static lift(edit: unknown): ResourceNotebookCellEdit {
		return edit as ResourceNotebookCellEdit;
	}
}

export class BulkCellEdits {
	constructor(..._args: unknown[]) { }
	async apply(): Promise<readonly never[]> {
		return [];
	}
}
