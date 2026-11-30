/*---------------------------------------------------------------------------------------------
 *  The slice of the `monaco` API the vendored Monarch grammars (./monarch/*.ts) are written
 *  against. Lets them be used unmodified apart from their import path.
 *--------------------------------------------------------------------------------------------*/

import { IndentAction as _IndentAction, LanguageConfiguration as _LanguageConfiguration } from '../../vs/editor/common/languages/languageConfiguration.js';
import { IMonarchLanguage as _IMonarchLanguage } from '../../vs/editor/standalone/common/monarch/monarchTypes.js';

export namespace languages {
	export const IndentAction = _IndentAction;
	export type LanguageConfiguration = _LanguageConfiguration;
	export type IMonarchLanguage = _IMonarchLanguage;
	export type ILanguageExtensionPoint = unknown;
}
