/*---------------------------------------------------------------------------------------------
 *  Workspace search (Go to File, Find in Files) implemented on top of IFileService.
 *
 *  Upstream uses ripgrep in a utility process (desktop) or a web worker over File System Access
 *  handles (web). PerryCode walks the folder through the file service in the UI thread, in
 *  small asynchronous steps, and reuses upstream's glob, ignore-file and match extraction code.
 *--------------------------------------------------------------------------------------------*/

import { CancellationToken } from '../../vs/base/common/cancellation.js';
import * as glob from '../../vs/base/common/glob.js';
import * as paths from '../../vs/base/common/path.js';
import { createRegExp } from '../../vs/base/common/strings.js';
import { URI } from '../../vs/base/common/uri.js';
import { IModelService } from '../../vs/editor/common/services/model.js';
import { IFileService } from '../../vs/platform/files/common/files.js';
import { ILogService } from '../../vs/platform/log/common/log.js';
import { ITelemetryService } from '../../vs/platform/telemetry/common/telemetry.js';
import { IUriIdentityService } from '../../vs/platform/uriIdentity/common/uriIdentity.js';
import { IEditorService } from '../../vs/workbench/services/editor/common/editorService.js';
import { IExtensionService } from '../../vs/workbench/services/extensions/common/extensions.js';
import { getFileResults } from '../../vs/workbench/services/search/common/getFileResults.js';
import { IgnoreFile } from '../../vs/workbench/services/search/common/ignoreFile.js';
import { ICommonQueryProps, IFileMatch, IFileQuery, IFolderQuery, IPatternInfo, ISearchComplete, ISearchProgressItem, ISearchResultProvider, ITextQuery, SearchProviderType } from '../../vs/workbench/services/search/common/search.js';
import { SearchService } from '../../vs/workbench/services/search/common/searchService.js';
import { Schemas } from '../../vs/base/common/network.js';

const DEFAULT_MAX_FILE_RESULTS = 20000;
const DEFAULT_MAX_TEXT_RESULTS = 20000;
const DEFAULT_MAX_FILE_SIZE = 16 * 1024 * 1024;
/** Number of files read concurrently during a text search. */
const READ_CONCURRENCY = 8;

interface IWalkedFile {
	readonly resource: URI;
	/** Path relative to the folder of the folder query, no leading slash. */
	readonly relativePath: string;
	readonly name: string;
	readonly size: number;
}

function createSearchRegExp(options: IPatternInfo): RegExp {
	return createRegExp(options.pattern, !!options.isRegExp, {
		wholeWord: options.isWordMatch,
		global: true,
		matchCase: options.isCaseSensitive,
		multiline: true,
		unicode: true,
	});
}

/** Looks like binary content when the first block contains a NUL byte. */
function isBinary(bytes: Uint8Array): boolean {
	const length = Math.min(bytes.length, 8192);
	for (let i = 0; i < length; i++) {
		if (bytes[i] === 0) {
			return true;
		}
	}
	return false;
}

export class FileServiceSearchProvider implements ISearchResultProvider {

	constructor(
		private readonly fileService: IFileService,
		private readonly uriIdentityService: IUriIdentityService,
		private readonly logService: ILogService
	) { }

	async getAIName(): Promise<string | undefined> {
		return undefined;
	}

	async clearCache(): Promise<void> { }

	async fileSearch(query: IFileQuery, token: CancellationToken = CancellationToken.None): Promise<ISearchComplete> {
		const results: IFileMatch[] = [];
		const max = query.maxResults || DEFAULT_MAX_FILE_RESULTS;
		let limitHit = false;

		// Cheap pre-filter; the quick pick does the real fuzzy scoring.
		const needle = query.filePattern ? query.filePattern.toLowerCase().replace(/[\s/\\]/g, '') : '';
		const globMatcher = query.filePattern && query.shouldGlobMatchFilePattern ? glob.parse(query.filePattern, { ignoreCase: true }) : undefined;
		const matches = (file: IWalkedFile): boolean => {
			if (globMatcher) {
				return !!globMatcher(file.relativePath);
			}
			if (!needle) {
				return true;
			}
			const haystack = file.relativePath.toLowerCase();
			let from = 0;
			for (let i = 0; i < needle.length; i++) {
				from = haystack.indexOf(needle[i], from);
				if (from === -1) {
					return false;
				}
				from++;
			}
			return true;
		};

		for (const folderQuery of query.folderQueries) {
			await this.walk(query, folderQuery, token, file => {
				if (!matches(file)) {
					return true;
				}
				if (results.length >= max) {
					limitHit = true;
					return false;
				}
				results.push({ resource: file.resource });
				return !query.exists;
			});
			if (limitHit || token.isCancellationRequested || (query.exists && results.length)) {
				break;
			}
		}

		return { results, limitHit, messages: [] };
	}

	async textSearch(query: ITextQuery, onProgress?: (p: ISearchProgressItem) => void, token: CancellationToken = CancellationToken.None): Promise<ISearchComplete> {
		const results: IFileMatch[] = [];
		const pattern = createSearchRegExp(query.contentPattern);
		const max = query.maxResults || DEFAULT_MAX_TEXT_RESULTS;
		const maxFileSize = query.maxFileSize || DEFAULT_MAX_FILE_SIZE;
		let resultCount = 0;
		let limitHit = false;

		const searchFile = async (file: IWalkedFile): Promise<void> => {
			if (token.isCancellationRequested || limitHit || file.size > maxFileSize) {
				return;
			}
			let bytes: Uint8Array;
			try {
				bytes = (await this.fileService.readFile(file.resource)).value.buffer;
			} catch (error) {
				this.logService.trace('[search] cannot read', file.resource.toString(), error);
				return;
			}
			if (token.isCancellationRequested || limitHit || isBinary(bytes)) {
				return;
			}
			const fileResults = getFileResults(bytes, pattern, {
				surroundingContext: query.surroundingContext ?? 0,
				previewOptions: query.previewOptions,
				remainingResultQuota: max - resultCount,
			});
			if (fileResults.length) {
				resultCount += fileResults.length;
				if (resultCount >= max) {
					limitHit = true;
				}
				const match: IFileMatch = { resource: file.resource, results: fileResults };
				results.push(match);
				onProgress?.(match);
			}
		};

		for (const folderQuery of query.folderQueries) {
			const pending = new Set<Promise<void>>();
			await this.walk(query, folderQuery, token, async file => {
				const work = searchFile(file).finally(() => pending.delete(work));
				pending.add(work);
				if (pending.size >= READ_CONCURRENCY) {
					await Promise.race(pending);
				}
				return !limitHit;
			});
			await Promise.all(pending);
			if (limitHit || token.isCancellationRequested) {
				break;
			}
		}

		return { results, limitHit, messages: [] };
	}

	/**
	 * Depth-first walk of a folder query. `onFile` returns `false` to stop the walk.
	 */
	private async walk(query: ICommonQueryProps<URI>, folderQuery: IFolderQuery<URI>, token: CancellationToken, onFile: (file: IWalkedFile) => boolean | Promise<boolean>): Promise<void> {
		const extUri = this.uriIdentityService.extUri;
		const ignoreGlobCase = query.ignoreGlobCase || folderQuery.ignoreGlobCase;
		const globOptions = { trimForExclusions: true, ignoreCase: ignoreGlobCase };
		const folderExcludes = folderQuery.excludePattern?.map(excludePattern => glob.parseExcludeExpression(excludePattern.pattern ?? {}, globOptions)) ?? [];
		const queryExclude = query.excludePattern && glob.parseExcludeExpression(query.excludePattern, { ignoreCase: query.ignoreGlobCase });
		const excludes = queryExclude ? [...folderExcludes, queryExclude] : folderExcludes;
		const excludeEvaluator: glob.IExcludeTreeEvaluator = {
			matchesExclude: (path, basename, hasSibling) => excludes.some(exclude => exclude.matchesExclude(path, basename, hasSibling)),
			isExcepted: (path, basename) => excludes.some(exclude => exclude.isExcepted(path, basename)),
			couldExceptionMatchBeneath: path => excludes.some(exclude => exclude.couldExceptionMatchBeneath(path)),
		};
		const includeOptions = query.ignoreGlobCase ? { ignoreCase: true } : undefined;
		const isIncluded = (relativePath: string, resource: URI): boolean => {
			if (folderQuery.includePattern && !glob.match(folderQuery.includePattern, relativePath, includeOptions)) {
				return false;
			}
			if (query.includePattern || query.usingSearchPaths) {
				if (query.includePattern && glob.match(query.includePattern, relativePath, includeOptions)) {
					return true;
				}
				if (query.usingSearchPaths) {
					return query.folderQueries.some(fq => extUri.isEqualOrParent(resource, fq.folder)
						&& (!fq.includePattern || !!glob.match(fq.includePattern, paths.posix.relative(fq.folder.path, resource.path), includeOptions)));
				}
				return false;
			}
			return true;
		};

		let stopped = false;

		const visit = async (directory: URI, prior: string, ignoreFile: IgnoreFile | undefined, isParentExcluded: boolean): Promise<void> => {
			if (stopped || token.isCancellationRequested) {
				return;
			}
			let children;
			try {
				children = (await this.fileService.resolve(directory, { resolveMetadata: true })).children ?? [];
			} catch (error) {
				this.logService.trace('[search] cannot list', directory.toString(), error);
				return;
			}

			const siblings = new Set(children.map(child => child.name));

			if (!folderQuery.disregardIgnoreFiles) {
				for (const name of ['.gitignore', '.ignore']) {
					if (siblings.has(name)) {
						try {
							const contents = (await this.fileService.readFile(extUri.joinPath(directory, name))).value.toString();
							ignoreFile = new IgnoreFile(contents, prior, ignoreFile, ignoreGlobCase);
						} catch {
							// unreadable ignore file: treat as absent
						}
					}
				}
			}

			const directories: { resource: URI; path: string; excluded: boolean }[] = [];
			for (const child of children) {
				if (stopped || token.isCancellationRequested) {
					return;
				}
				if (child.isSymbolicLink && (folderQuery.ignoreSymlinks || child.isDirectory)) {
					continue; // never follow directory links: avoids cycles
				}
				const path = prior + child.name;
				const relativePath = path.slice(1);
				const { isExcluded, isVisited } = glob.evaluateExcludeTreeEntry(excludeEvaluator, {
					path: relativePath,
					basename: child.name,
					isDirectory: child.isDirectory,
					isParentExcluded,
					isHidden: () => !!ignoreFile && !ignoreFile.isPathIncludedInTraversal(path, child.isDirectory),
					hasSibling: name => siblings.has(name),
				});
				if (!isVisited) {
					continue;
				}
				if (child.isDirectory) {
					directories.push({ resource: child.resource, path: path + '/', excluded: isExcluded });
				} else if (!isExcluded && isIncluded(relativePath, child.resource)) {
					if (await onFile({ resource: child.resource, relativePath, name: child.name, size: child.size ?? 0 }) === false) {
						stopped = true;
						return;
					}
				}
			}

			for (const dir of directories) {
				await visit(dir.resource, dir.path, ignoreFile, dir.excluded);
			}
		};

		await visit(folderQuery.folder, '/', undefined, false);
	}
}

export class PerryCodeSearchService extends SearchService {

	constructor(
		@IModelService modelService: IModelService,
		@IEditorService editorService: IEditorService,
		@ITelemetryService telemetryService: ITelemetryService,
		@ILogService logService: ILogService,
		@IExtensionService extensionService: IExtensionService,
		@IFileService fileService: IFileService,
		@IUriIdentityService uriIdentityService: IUriIdentityService,
	) {
		super(modelService, editorService, telemetryService, logService, extensionService, fileService, uriIdentityService);

		const provider = new FileServiceSearchProvider(fileService, uriIdentityService, logService);
		this._register(this.registerSearchResultProvider(Schemas.file, SearchProviderType.file, provider));
		this._register(this.registerSearchResultProvider(Schemas.file, SearchProviderType.text, provider));
	}
}
