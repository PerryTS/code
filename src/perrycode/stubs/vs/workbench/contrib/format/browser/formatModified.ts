/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { ITextModel } from '../../../../editor/common/model.js';
import { Range } from '../../../../editor/common/core/range.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';

/** "Format modified lines" needs source control; without it there are no modified ranges. */
export async function getModifiedRanges(_accessor: ServicesAccessor, _modified: ITextModel): Promise<Range[] | undefined | null> {
	return undefined;
}
