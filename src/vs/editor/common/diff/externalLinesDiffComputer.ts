/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { DefaultLinesDiffComputer } from './defaultLinesDiffComputer/defaultLinesDiffComputer.js';
import { ILinesDiffComputer } from './linesDiffComputer.js';

/**
 * The "advanced-external" / "advanced-wasm" diff algorithms load a separate (optionally
 * WebAssembly) module at run time. PerryCode answers with the built-in advanced algorithm.
 */
export async function getExternalLinesDiffComputer(_useWasm: boolean): Promise<ILinesDiffComputer> {
	return new DefaultLinesDiffComputer();
}
