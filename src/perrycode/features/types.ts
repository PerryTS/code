/*---------------------------------------------------------------------------------------------
 *  PerryCode feature modules: the contract between a feature's parts and the build.
 *  See src/perrycode/features/README.md.
 *--------------------------------------------------------------------------------------------*/

import type { IpcRenderer } from 'electron';

/** `features/<name>/main.ts` default export: registers the feature's ipcMain handlers. */
export type FeatureHostRegistration = () => void;

/**
 * `features/<name>/preload.ts` default export: builds the object the page sees as
 * `window.perrycode.features[<name>]`. Only plain functions over literal channel names.
 */
export type FeatureBridgeFactory = (ipc: IpcRenderer) => unknown;

/** `features/<name>/feature.json` */
export interface IFeatureManifest {
	readonly description: string;
	/**
	 * Upstream modules (paths under src/vs, e.g. `vs/workbench/contrib/x/browser/x.ts`) whose
	 * stub in src/perrycode/stubs must not be applied while this feature is in the build: the
	 * feature needs the real module.
	 */
	readonly lifts?: string[];
	/**
	 * Packages the host part (`main.ts`) loads at run time instead of bundling, i.e. native Node
	 * modules such as `node-pty`. Electron needs them installed (package.json dependencies);
	 * Feather provides them itself (Perry implements node-pty natively).
	 */
	readonly hostModules?: string[];
	/** Other features this one needs. */
	readonly requires?: string[];
}
