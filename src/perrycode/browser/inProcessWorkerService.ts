/*---------------------------------------------------------------------------------------------
 *  IWebWorkerService without Web Workers.
 *
 *  Upstream starts workers from a Blob that contains generated source (`await import(url)`),
 *  i.e. code that only exists at run time. An ahead-of-time compiled app cannot do that, and
 *  every real worker would be a separately compiled image. PerryCode therefore runs the
 *  "worker" side in the same thread: the upstream client and server protocol objects are wired
 *  back to back, messages are delivered asynchronously (macrotask) like a real worker would.
 *
 *  Only the workers listed in `factories` exist. Cost: diffing and link detection run on the
 *  UI thread.
 *--------------------------------------------------------------------------------------------*/

import { Emitter } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import { IWebWorker, IWebWorkerClient, IWebWorkerServerRequestHandler, IWebWorkerServerRequestHandlerFactory, Message, WebWorkerClient, WebWorkerServer } from '../../vs/base/common/worker/webWorker.js';
import { EditorWorker } from '../../vs/editor/common/services/editorWebWorker.js';
import { WebWorkerDescriptor } from '../../vs/platform/webWorker/browser/webWorkerDescriptor.js';
import { IWebWorkerService } from '../../vs/platform/webWorker/browser/webWorkerService.js';
import { create as createOutputLinkComputer } from '../../vs/workbench/contrib/output/common/outputLinkComputer.js';

/** Keyed by WebWorkerDescriptor.label. */
const factories: Record<string, IWebWorkerServerRequestHandlerFactory<IWebWorkerServerRequestHandler>> = {
	'editorWorkerService': () => new EditorWorker(null),
	'OutputLinkDetectionWorker': createOutputLinkComputer,
};

let lastWorkerId = 0;

class InProcessWorker extends Disposable implements IWebWorker {

	private readonly id = ++lastWorkerId;
	private disposed = false;

	private readonly _onMessage = this._register(new Emitter<Message>());
	readonly onMessage = this._onMessage.event;

	private readonly _onError = this._register(new Emitter<unknown>());
	readonly onError = this._onError.event;

	private readonly server: WebWorkerServer<IWebWorkerServerRequestHandler>;

	constructor(factory: IWebWorkerServerRequestHandlerFactory<IWebWorkerServerRequestHandler>) {
		super();
		this.server = new WebWorkerServer(message => this.deliver(() => this._onMessage.fire(message)), factory);
	}

	getId(): number {
		return this.id;
	}

	postMessage(message: Message): void {
		this.deliver(() => this.server.onmessage(message));
	}

	private deliver(fn: () => void): void {
		setTimeout(() => {
			if (this.disposed) {
				return;
			}
			try {
				fn();
			} catch (error) {
				this._onError.fire(error);
			}
		}, 0);
	}

	override dispose(): void {
		this.disposed = true;
		super.dispose();
	}
}

export class InProcessWorkerService implements IWebWorkerService {

	declare readonly _serviceBrand: undefined;

	createWorkerClient<T extends object>(workerDescriptor: WebWorkerDescriptor | Worker | Promise<Worker>): IWebWorkerClient<T> {
		const label = workerDescriptor instanceof WebWorkerDescriptor ? workerDescriptor.label : undefined;
		const factory = label ? factories[label] : undefined;
		if (!factory) {
			throw new Error(`PerryCode has no in-process implementation for worker "${label ?? 'unknown'}"`);
		}
		return new WebWorkerClient<T>(new InProcessWorker(factory));
	}

	getWorkerUrl(): string {
		throw new Error('PerryCode does not load worker scripts');
	}
}
