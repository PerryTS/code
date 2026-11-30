/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

/**
 * Upstream loads optional npm packages (iconv-lite, jschardet, xterm, ...) at run time by
 * injecting scripts or `import()`ing a computed URL. PerryCode is compiled ahead of time and
 * ships no such packages, so the request fails with a clear reason. Consequence: only UTF-8
 * (with or without BOM) and UTF-16 text is supported; other encodings cannot be decoded.
 */
export async function importAMDNodeModule<T>(nodeModuleName: string, _pathInsideNodeModule: string, _isBuilt?: boolean): Promise<T> {
	throw new Error(`'${nodeModuleName}' is not part of PerryCode (no run time module loading)`);
}

export function resolveAmdNodeModulePath(nodeModuleName: string, _pathInsideNodeModule: string): string {
	throw new Error(`'${nodeModuleName}' is not part of PerryCode (no run time module loading)`);
}
