/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

/**
 * Startup timing (upstream measures in a blob Web Worker, which Perry has no use for). Kept code
 * (the terminal service) only reports performance marks; the service drops them.
 */
export interface ITimerService {
	readonly _serviceBrand: undefined;
	setPerformanceMarks(source: string, marks: unknown[]): void;
}

export const ITimerService = createDecorator<ITimerService>('timerService');
