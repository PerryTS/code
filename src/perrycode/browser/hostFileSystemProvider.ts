/*---------------------------------------------------------------------------------------------
 *  File system provider backed by the PerryCode host bridge (real disk).
 *--------------------------------------------------------------------------------------------*/

import { Emitter, Event } from '../../vs/base/common/event.js';
import { Disposable, IDisposable, toDisposable } from '../../vs/base/common/lifecycle.js';
import { URI } from '../../vs/base/common/uri.js';
import { createFileSystemProviderError, FileSystemProviderCapabilities, FileSystemProviderErrorCode, FileType, IFileChange, IFileDeleteOptions, IFileOverwriteOptions, IFileSystemProviderWithFileReadWriteCapability, IFileWriteOptions, IStat, IWatchOptions, FilePermission } from '../../vs/platform/files/common/files.js';
import { IHostFs, IHostFsError } from '../common/host.js';

const knownCodes = new Set<string>([
	FileSystemProviderErrorCode.FileExists,
	FileSystemProviderErrorCode.FileNotFound,
	FileSystemProviderErrorCode.FileNotADirectory,
	FileSystemProviderErrorCode.FileIsADirectory,
	FileSystemProviderErrorCode.NoPermissions,
	FileSystemProviderErrorCode.Unavailable,
]);

function toProviderError(error: unknown): Error {
	const e = error as Partial<IHostFsError> & { message?: string };
	// Electron prefixes rejected invoke() errors; the host encodes the code as "[Code] message".
	const match = /\[(\w+)\]\s*(.*)$/s.exec(String(e?.message ?? error));
	const code = e?.code && knownCodes.has(e.code) ? e.code : (match && knownCodes.has(match[1]) ? match[1] : FileSystemProviderErrorCode.Unknown);
	return createFileSystemProviderError(match ? match[2] : String(e?.message ?? error), code as FileSystemProviderErrorCode);
}

let watchIds = 0;
const watchListeners = new Map<number, (changes: { type: number; path: string }[]) => void>();
let watchHooked = false;

export class HostFileSystemProvider extends Disposable implements IFileSystemProviderWithFileReadWriteCapability {

	readonly capabilities: FileSystemProviderCapabilities;
	readonly onDidChangeCapabilities = Event.None;

	private readonly _onDidChangeFile = this._register(new Emitter<readonly IFileChange[]>());
	readonly onDidChangeFile = this._onDidChangeFile.event;

	/**
	 * @param root when set, resource paths are resolved below this directory (used to
	 * map the `vscode-userdata` scheme onto the user data directory on disk).
	 */
	constructor(
		private readonly fs: IHostFs,
		private readonly scheme: string,
		private readonly root: string,
		caseSensitive: boolean
	) {
		super();
		this.capabilities = FileSystemProviderCapabilities.FileReadWrite
			| FileSystemProviderCapabilities.FileFolderCopy
			| (caseSensitive ? FileSystemProviderCapabilities.PathCaseSensitive : 0);
		if (!watchHooked) {
			watchHooked = true;
			fs.onDidChange((id, changes) => watchListeners.get(id)?.(changes));
		}
	}

	private toPath(resource: URI): string {
		return this.root ? this.root + (resource.path === '/' ? '' : resource.path) : resource.path;
	}

	private toResource(path: string): URI {
		return URI.from({ scheme: this.scheme, path: this.root ? (path.substring(this.root.length) || '/') : path });
	}

	async stat(resource: URI): Promise<IStat> {
		try {
			const stat = await this.fs.stat(this.toPath(resource));
			return { type: stat.type as FileType, ctime: stat.ctime, mtime: stat.mtime, size: stat.size, permissions: stat.readonly ? FilePermission.Readonly : undefined };
		} catch (error) {
			throw toProviderError(error);
		}
	}

	async readdir(resource: URI): Promise<[string, FileType][]> {
		try {
			return await this.fs.readdir(this.toPath(resource)) as [string, FileType][];
		} catch (error) {
			throw toProviderError(error);
		}
	}

	async readFile(resource: URI): Promise<Uint8Array> {
		try {
			return await this.fs.readFile(this.toPath(resource));
		} catch (error) {
			throw toProviderError(error);
		}
	}

	async writeFile(resource: URI, content: Uint8Array, opts: IFileWriteOptions): Promise<void> {
		try {
			await this.fs.writeFile(this.toPath(resource), content, { create: opts.create, overwrite: opts.overwrite });
		} catch (error) {
			throw toProviderError(error);
		}
	}

	async mkdir(resource: URI): Promise<void> {
		try {
			await this.fs.mkdir(this.toPath(resource));
		} catch (error) {
			throw toProviderError(error);
		}
	}

	async delete(resource: URI, opts: IFileDeleteOptions): Promise<void> {
		try {
			await this.fs.delete(this.toPath(resource), { recursive: opts.recursive });
		} catch (error) {
			throw toProviderError(error);
		}
	}

	async rename(from: URI, to: URI, opts: IFileOverwriteOptions): Promise<void> {
		try {
			await this.fs.rename(this.toPath(from), this.toPath(to), { overwrite: opts.overwrite });
		} catch (error) {
			throw toProviderError(error);
		}
	}

	async copy(from: URI, to: URI, opts: IFileOverwriteOptions): Promise<void> {
		try {
			await this.fs.copy(this.toPath(from), this.toPath(to), { overwrite: opts.overwrite });
		} catch (error) {
			throw toProviderError(error);
		}
	}

	watch(resource: URI, opts: IWatchOptions): IDisposable {
		const id = ++watchIds;
		watchListeners.set(id, changes => {
			this._onDidChangeFile.fire(changes.map(change => ({ type: change.type, resource: this.toResource(change.path) })));
		});
		this.fs.watch(id, this.toPath(resource), opts.recursive).catch(() => { /* not watchable: ignore */ });
		return toDisposable(() => {
			watchListeners.delete(id);
			this.fs.unwatch(id).catch(() => { });
		});
	}
}
