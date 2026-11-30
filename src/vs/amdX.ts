/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

/**
 * Upstream loads optional npm packages (iconv-lite, jschardet, xterm, ...) at run time by
 * injecting scripts or `import()`ing a computed URL. PerryCode is compiled ahead of time, so a
 * package exists only if a feature module imported it statically and registered it here
 * (`registerStaticNodeModule`, e.g. features/terminal registers xterm.js). Everything else fails
 * with a clear reason. Consequence: only UTF-8 (with or without BOM) and UTF-16 text is
 * supported; other encodings cannot be decoded.
 */

const staticModules = new Map<string, unknown>();

/** Makes a statically imported package available to upstream's `importAMDNodeModule(name, path)`. */
export function registerStaticNodeModule(nodeModuleName: string, pathInsideNodeModule: string, module: unknown): void {
	staticModules.set(`${nodeModuleName}/${pathInsideNodeModule}`, module);
}

export async function importAMDNodeModule<T>(nodeModuleName: string, pathInsideNodeModule: string, _isBuilt?: boolean): Promise<T> {
	const module = staticModules.get(`${nodeModuleName}/${pathInsideNodeModule}`);
	if (module === undefined) {
		throw new Error(`'${nodeModuleName}' is not part of PerryCode (no run time module loading)`);
	}
	return module as T;
}

export function resolveAmdNodeModulePath(nodeModuleName: string, _pathInsideNodeModule: string): string {
	throw new Error(`'${nodeModuleName}' is not part of PerryCode (no run time module loading)`);
}
