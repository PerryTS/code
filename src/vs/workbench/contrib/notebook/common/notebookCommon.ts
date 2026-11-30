/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { Schemas } from '../../../../base/common/network.js';
import { URI } from '../../../../base/common/uri.js';

export enum NotebookCellsChangeType {
	ModelChange = 1,
	Move = 2,
	ChangeCellLanguage = 5,
	Initialize = 6,
	ChangeCellMetadata = 7,
	Output = 8,
	OutputItem = 9,
	ChangeCellContent = 10,
	ChangeDocumentMetadata = 11,
	ChangeCellInternalMetadata = 12,
	ChangeCellMime = 13,
	Unknown = 100
}

export enum NotebookFindScopeType {
	Cells = 'cells',
	Text = 'text',
	None = 'none'
}

/** No notebook documents exist, so no URI is ever a notebook cell. */
export namespace CellUri {
	export const scheme = Schemas.vscodeNotebookCell;
	export function parse(_cell: URI): { notebook: URI; handle: number } | undefined {
		return undefined;
	}
}
