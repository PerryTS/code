/*---------------------------------------------------------------------------------------------
 *  Syntax highlighting without TextMate, oniguruma or WebAssembly.
 *
 *  Upstream tokenizes with TextMate grammars (vscode-textmate + oniguruma compiled to wasm) or
 *  tree-sitter (wasm). PerryCode uses the Monarch engine that ships in the editor sources
 *  (plain JS, JS regular expressions) with the grammars of monaco-editor.
 *
 *  Monarch produces token types such as `keyword.ts` or `string.key.json`; VS Code themes
 *  style TextMate scopes. `scopesFor` maps the former onto the latter so the regular VS Code
 *  color themes apply.
 *--------------------------------------------------------------------------------------------*/

import { createStyleSheet } from '../../vs/base/browser/domStylesheets.js';
import { Color } from '../../vs/base/common/color.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import { ColorId, FontStyle, LanguageId, MetadataConsts } from '../../vs/editor/common/encodedTokenAttributes.js';
import { TokenizationRegistry } from '../../vs/editor/common/languages.js';
import { ILanguageService } from '../../vs/editor/common/languages/language.js';
import { generateTokensCSSForColorMap, toStandardTokenType } from '../../vs/editor/common/languages/supports/tokenization.js';
import { compile } from '../../vs/editor/standalone/common/monarch/monarchCompile.js';
import { MonarchTokenizer } from '../../vs/editor/standalone/common/monarch/monarchLexer.js';
import { IStandaloneThemeService } from '../../vs/editor/standalone/common/standaloneTheme.js';
import { IConfigurationService } from '../../vs/platform/configuration/common/configuration.js';
import { IWorkbenchContribution } from '../../vs/workbench/common/contributions.js';
import { ColorThemeData } from '../../vs/workbench/services/themes/common/colorThemeData.js';
import { IWorkbenchThemeService } from '../../vs/workbench/services/themes/common/workbenchThemeService.js';
import { grammars } from './grammars.js';

/** Monarch token type prefix -> TextMate scopes to probe, most specific first. First match wins. */
const scopeTable: [prefix: string, scopes: string[]][] = [
	['comment.doc', ['comment.block.documentation', 'comment']],
	['comment', ['comment']],
	['string.escape', ['constant.character.escape']],
	['string.key.json', ['support.type.property-name.json', 'support.type.property-name']],
	['string.regexp', ['string.regexp']],
	['string.link', ['markup.underline.link']],
	['string.target', ['markup.underline.link']],
	['string', ['string']],
	['regexp', ['string.regexp']],
	['number', ['constant.numeric']],
	['keyword.json', ['constant.language']],
	['keyword.flow', ['keyword.control']],
	['keyword.md', ['markup.heading', 'entity.name.section']],
	['keyword.table', ['punctuation.definition.table']],
	['keyword', ['keyword']],
	['operator', ['keyword.operator']],
	['delimiter.html', ['punctuation.definition.tag']],
	['delimiter.xml', ['punctuation.definition.tag']],
	['delimiter', []],
	['type.identifier', ['entity.name.type', 'support.type']],
	['type.yaml', ['entity.name.tag']],
	['type', ['storage.type', 'support.type']],
	['tag', ['entity.name.tag']],
	['metatag', ['meta.tag', 'entity.name.tag']],
	['attribute.name', ['entity.other.attribute-name']],
	['attribute.value.number', ['constant.numeric']],
	['attribute.value.unit', ['keyword.other.unit']],
	['attribute.value.hex', ['constant.other.color']],
	['attribute.value', ['string']],
	['annotation', ['storage.type.annotation', 'meta.decorator', 'entity.name.function']],
	['constant', ['constant.language']],
	['variable.predefined', ['variable.language', 'support.variable']],
	['variable.md', ['markup.inline.raw']],
	['variable', ['variable']],
	['identifier', ['variable']],
	['namespace', ['entity.name.namespace', 'entity.name.type']],
	['function', ['entity.name.function']],
	['predefined', ['support.function']],
	['key', ['support.type.property-name']],
	['emphasis', ['markup.italic']],
	['strong', ['markup.bold']],
	['invalid', ['invalid']],
];

function scopesFor(tokenType: string): string[] {
	for (const [prefix, scopes] of scopeTable) {
		if (tokenType === prefix || tokenType.startsWith(prefix + '.')) {
			return scopes;
		}
	}
	return [];
}

/** The part of the standalone editor's TokenTheme that the Monarch lexer calls. */
class WorkbenchTokenTheme {

	private readonly cache = new Map<string, number>();

	constructor(private readonly getTheme: () => ColorThemeData) { }

	reset(): void {
		this.cache.clear();
	}

	match(languageId: LanguageId, tokenType: string): number {
		let metadata = this.cache.get(tokenType);
		if (metadata === undefined) {
			metadata = this.compute(tokenType);
			this.cache.set(tokenType, metadata);
		}
		return (metadata | (languageId << MetadataConsts.LANGUAGEID_OFFSET)) >>> 0;
	}

	private compute(tokenType: string): number {
		const theme = this.getTheme();
		let foreground: number = ColorId.DefaultForeground;
		let fontStyle = FontStyle.None;
		const scopes = scopesFor(tokenType);
		if (scopes.length) {
			const style = theme.resolveScopes(scopes.map(scope => [scope]));
			if (style) {
				if (style.foreground) {
					foreground = theme.getTokenColorIndex().get(style.foreground);
				}
				fontStyle = (style.italic ? FontStyle.Italic : 0) | (style.bold ? FontStyle.Bold : 0) | (style.underline ? FontStyle.Underline : 0) | (style.strikethrough ? FontStyle.Strikethrough : 0);
			}
		}
		return (
			(fontStyle << MetadataConsts.FONT_STYLE_OFFSET)
			| (foreground << MetadataConsts.FOREGROUND_OFFSET)
			| (ColorId.DefaultBackground << MetadataConsts.BACKGROUND_OFFSET)
			| (toStandardTokenType(tokenType) << MetadataConsts.TOKEN_TYPE_OFFSET)
		) >>> 0;
	}
}

export class MonarchTokenizationContribution extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'perrycode.monarchTokenization';

	private readonly tokenTheme: WorkbenchTokenTheme;
	private readonly styleElement = createStyleSheet();
	private colorMapKey = '';

	constructor(
		@ILanguageService languageService: ILanguageService,
		@IWorkbenchThemeService private readonly themeService: IWorkbenchThemeService,
		@IConfigurationService configurationService: IConfigurationService,
	) {
		super();
		this.styleElement.className = 'perrycode-token-colors';
		this._register({ dispose: () => this.styleElement.remove() });

		this.tokenTheme = new WorkbenchTokenTheme(() => this.themeService.getColorTheme() as ColorThemeData);
		const tokenTheme = this.tokenTheme;
		const themeAdapter = { getColorTheme: () => ({ tokenTheme }) } as unknown as IStandaloneThemeService;

		for (const languageId of Object.keys(grammars)) {
			// The getter runs when the first file of that language is tokenized.
			let support: Promise<MonarchTokenizer | null> | undefined;
			this._register(TokenizationRegistry.registerFactory(languageId, {
				get tokenizationSupport() {
					support ??= Promise.resolve().then(() => {
						try {
							return new MonarchTokenizer(languageService, themeAdapter, languageId, compile(languageId, grammars[languageId]), configurationService);
						} catch (error) {
							console.error(`[perrycode] grammar for ${languageId} failed to compile`, error);
							return null;
						}
					});
					return support;
				}
			}));
		}

		this.applyTheme(false);
		this._register(this.themeService.onDidColorThemeChange(() => this.applyTheme(true)));
	}

	private applyTheme(retokenize: boolean): void {
		const theme = this.themeService.getColorTheme() as ColorThemeData;
		this.tokenTheme.reset();
		// Resolve every mapped scope once so the theme's color index is complete before it is published.
		for (const [prefix] of scopeTable) {
			this.tokenTheme.match(0, prefix);
		}
		const colors = theme.tokenColorMap;
		const key = colors.join(',');
		if (key !== this.colorMapKey) {
			this.colorMapKey = key;
			const colorMap = [null!, ...colors.slice(1).map(color => Color.fromHex(color))];
			this.styleElement.textContent = generateTokensCSSForColorMap(colorMap);
			TokenizationRegistry.setColorMap(colorMap);
		}
		if (retokenize) {
			TokenizationRegistry.handleChange(Object.keys(grammars));
		}
	}
}
