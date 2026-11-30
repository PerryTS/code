/*---------------------------------------------------------------------------------------------
 *  PerryCode stub. Replaces the upstream module of the same path at build time (see
 *  scripts/build.mjs, stubsPlugin). Exports only what kept code imports.
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../../../base/common/event.js';
import { InstantiationType, registerSingleton } from '../../../../platform/instantiation/common/extensions.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

export interface IWorkbenchAssignmentService {
	readonly _serviceBrand: undefined;
	readonly onDidRefetchAssignments: Event<void>;
	getTreatment<T extends string | number | boolean>(name: string): Promise<T | undefined>;
	getCurrentExperiments(): Promise<string[] | undefined>;
	addTelemetryAssignmentFilter(filter: unknown): void;
	getTreatmentWithAssignment<T extends string | number | boolean>(name: string): Promise<{ readonly value: T | undefined; readonly hasAssignment: Promise<boolean> }>;
}

export const IWorkbenchAssignmentService = createDecorator<IWorkbenchAssignmentService>('assignmentService');

/** No experiments: PerryCode never contacts an experimentation service. */
class NoAssignmentService implements IWorkbenchAssignmentService {
	declare readonly _serviceBrand: undefined;
	readonly onDidRefetchAssignments = Event.None;
	async getTreatment() { return undefined; }
	async getCurrentExperiments() { return undefined; }
	addTelemetryAssignmentFilter() { }
	async getTreatmentWithAssignment() { return { value: undefined, hasAssignment: Promise.resolve(false) }; }
}

registerSingleton(IWorkbenchAssignmentService, NoAssignmentService, InstantiationType.Delayed);
