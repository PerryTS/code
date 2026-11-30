/*---------------------------------------------------------------------------------------------
 *  Monarch grammar for JSON / JSON with comments (monaco-editor has no Monarch JSON grammar).
 *--------------------------------------------------------------------------------------------*/

import { languages } from './monaco.js';

export const language = <languages.IMonarchLanguage>{
	defaultToken: 'invalid',
	tokenPostfix: '.json',

	tokenizer: {
		root: [
			[/[{}]/, 'delimiter.bracket'],
			[/[\[\]]/, 'delimiter.array'],
			[/"(?:[^"\\]|\\.)*"(?=\s*:)/, 'string.key'],
			[/"/, 'string.value', '@string'],
			[/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/, 'number'],
			[/\b(?:true|false|null)\b/, 'keyword'],
			[/:/, 'delimiter.colon'],
			[/,/, 'delimiter.comma'],
			[/\/\/.*$/, 'comment'],
			[/\/\*/, 'comment', '@comment'],
			[/\s+/, ''],
		],
		string: [
			[/[^\\"]+/, 'string.value'],
			[/\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4})/, 'string.escape'],
			[/\\./, 'string.escape.invalid'],
			[/"/, 'string.value', '@pop'],
		],
		comment: [
			[/[^*/]+/, 'comment'],
			[/\*\//, 'comment', '@pop'],
			[/[*/]/, 'comment'],
		],
	}
};
