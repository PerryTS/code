/*---------------------------------------------------------------------------------------------
 *  VS Code language id -> Monarch grammar.
 *
 *  Static imports only: every grammar is part of the compiled bundle. A grammar is compiled
 *  into a lexer the first time a file of that language is opened.
 *--------------------------------------------------------------------------------------------*/

import { IMonarchLanguage } from '../../vs/editor/standalone/common/monarch/monarchTypes.js';
import { language as json } from './json.js';
import { language as bat } from './monarch/bat.js';
import { language as clojure } from './monarch/clojure.js';
import { language as coffee } from './monarch/coffee.js';
import { language as cpp } from './monarch/cpp.js';
import { language as csharp } from './monarch/csharp.js';
import { language as css } from './monarch/css.js';
import { language as dart } from './monarch/dart.js';
import { language as dockerfile } from './monarch/dockerfile.js';
import { language as fsharp } from './monarch/fsharp.js';
import { language as go } from './monarch/go.js';
import { language as handlebars } from './monarch/handlebars.js';
import { language as html } from './monarch/html.js';
import { language as ini } from './monarch/ini.js';
import { language as java } from './monarch/java.js';
import { language as javascript } from './monarch/javascript.js';
import { language as julia } from './monarch/julia.js';
import { language as less } from './monarch/less.js';
import { language as lua } from './monarch/lua.js';
import { language as markdown } from './monarch/markdown.js';
import { language as objectiveC } from './monarch/objective-c.js';
import { language as perl } from './monarch/perl.js';
import { language as php } from './monarch/php.js';
import { language as powershell } from './monarch/powershell.js';
import { language as pug } from './monarch/pug.js';
import { language as python } from './monarch/python.js';
import { language as r } from './monarch/r.js';
import { language as razor } from './monarch/razor.js';
import { language as restructuredtext } from './monarch/restructuredtext.js';
import { language as ruby } from './monarch/ruby.js';
import { language as rust } from './monarch/rust.js';
import { language as scss } from './monarch/scss.js';
import { language as shell } from './monarch/shell.js';
import { language as sql } from './monarch/sql.js';
import { language as swift } from './monarch/swift.js';
import { language as typescript } from './monarch/typescript.js';
import { language as vb } from './monarch/vb.js';
import { language as xml } from './monarch/xml.js';
import { language as yaml } from './monarch/yaml.js';

export const grammars: Record<string, IMonarchLanguage> = {
	'bat': bat,
	'clojure': clojure,
	'coffeescript': coffee,
	'c': cpp,
	'cpp': cpp,
	'cuda-cpp': cpp,
	'csharp': csharp,
	'css': css,
	'dart': dart,
	'dockerfile': dockerfile,
	'fsharp': fsharp,
	'go': go,
	'handlebars': handlebars,
	'html': html,
	'ini': ini,
	'properties': ini,
	'java': java,
	'javascript': javascript,
	'javascriptreact': javascript,
	'json': json,
	'jsonc': json,
	'jsonl': json,
	'snippets': json,
	'julia': julia,
	'less': less,
	'lua': lua,
	'markdown': markdown,
	'objective-c': objectiveC,
	'objective-cpp': objectiveC,
	'perl': perl,
	'php': php,
	'powershell': powershell,
	'jade': pug,
	'python': python,
	'r': r,
	'razor': razor,
	'restructuredtext': restructuredtext,
	'ruby': ruby,
	'rust': rust,
	'scss': scss,
	'shellscript': shell,
	'sql': sql,
	'swift': swift,
	'typescript': typescript,
	'typescriptreact': typescript,
	'vb': vb,
	'xml': xml,
	'xsl': xml,
	'yaml': yaml,
	'dockercompose': yaml,
};
