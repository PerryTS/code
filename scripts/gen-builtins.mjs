// Generates PerryCode's declarative built-ins from upstream sources (run after changing upstream.lock.json):
//
//   src/perrycode/builtin/extensions.json   manifests + text resources of data-only VS Code extensions
//                                           (themes, file icon theme, language definitions, snippets)
//   src/perrycode/builtin/assets/           binary resources (icon font)
//   src/perrycode/languages/monarch/*.ts    Monarch grammars from monaco-editor
//
// Only extensions without code are taken, and only the contribution points PerryCode implements.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const extRoot = path.join(root, 'upstream/vscode/extensions');
const outDir = path.join(root, 'src/perrycode/builtin');
const KEEP = ['languages', 'themes', 'iconThemes', 'snippets', 'configurationDefaults'];
const EXCLUDE = new Set(['prompt-basics', 'search-result', 'ipynb', 'theme-modern-icons', 'vscode-api-tests', 'vscode-colorize-tests', 'vscode-colorize-perf-tests', 'vscode-test-resolver']);

// JSON with comments / trailing commas -> value
function parseJsonc(text) {
	let out = '', i = 0, inString = false;
	while (i < text.length) {
		const ch = text[i], next = text[i + 1];
		if (inString) {
			out += ch;
			if (ch === '\\') { out += next; i += 2; continue; }
			if (ch === '"') { inString = false; }
			i++;
		} else if (ch === '"') { inString = true; out += ch; i++; }
		else if (ch === '/' && next === '/') { while (i < text.length && text[i] !== '\n') { i++; } }
		else if (ch === '/' && next === '*') { i = text.indexOf('*/', i + 2) + 2; }
		else { out += ch; i++; }
	}
	return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

const extensions = [];
const assets = [];
let textBytes = 0;

for (const name of fs.readdirSync(extRoot).sort()) {
	const dir = path.join(extRoot, name);
	const manifestPath = path.join(dir, 'package.json');
	if (EXCLUDE.has(name) || !fs.existsSync(manifestPath)) { continue; }
	const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
	if (manifest.main || manifest.browser || !manifest.contributes) { continue; } // has code
	const nlsPath = path.join(dir, 'package.nls.json');
	const nls = fs.existsSync(nlsPath) ? JSON.parse(fs.readFileSync(nlsPath, 'utf8')) : {};
	const localize = value => typeof value === 'string'
		? value.replace(/^%([^%]+)%$/, (m, key) => typeof nls[key] === 'string' ? nls[key] : nls[key]?.message ?? m)
		: Array.isArray(value) ? value.map(localize)
			: value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, localize(v)])) : value;

	const contributes = {};
	for (const key of KEEP) {
		if (manifest.contributes[key]) { contributes[key] = localize(manifest.contributes[key]); }
	}
	if (!Object.keys(contributes).length) { continue; }

	const files = {};
	const addText = rel => {
		rel = path.posix.normalize(rel);
		if (files[rel] !== undefined) { return; }
		const abs = path.join(dir, rel);
		if (!fs.existsSync(abs)) { console.warn(`  missing ${name}/${rel}`); return; }
		const text = fs.readFileSync(abs, 'utf8');
		// Re-serialize JSON compactly: drops comments and whitespace.
		let stored = text;
		try { stored = JSON.stringify(parseJsonc(text)); } catch { /* keep as is */ }
		files[rel] = stored;
		textBytes += stored.length;
		return stored;
	};

	for (const language of contributes.languages ?? []) {
		if (language.configuration) { addText(language.configuration); }
		delete language.icon; // per-language icons are covered by the file icon theme
	}
	for (const snippet of contributes.snippets ?? []) { addText(snippet.path); }
	for (const theme of contributes.themes ?? []) {
		// follow "include" chains
		const queue = [theme.path];
		while (queue.length) {
			const rel = path.posix.normalize(queue.pop());
			const stored = addText(rel);
			if (!stored) { continue; }
			try {
				const json = JSON.parse(stored);
				if (json.include) { queue.push(path.posix.join(path.posix.dirname(rel), json.include)); }
			} catch { /* tmTheme */ }
		}
	}
	for (const iconTheme of contributes.iconThemes ?? []) {
		const stored = addText(iconTheme.path);
		for (const font of JSON.parse(stored).fonts ?? []) {
			for (const src of font.src ?? []) {
				const rel = path.posix.join(path.posix.dirname(path.posix.normalize(iconTheme.path)), src.path);
				assets.push({ from: path.join(dir, rel), to: path.posix.join(name, rel) });
			}
		}
	}

	extensions.push({ dir: name, name: manifest.name, publisher: manifest.publisher ?? 'vscode', version: manifest.version ?? '1.0.0', displayName: localize(manifest.displayName) ?? manifest.name, contributes, files });
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(path.join(outDir, 'assets'), { recursive: true });
fs.writeFileSync(path.join(outDir, 'extensions.json'), JSON.stringify(extensions));
for (const asset of assets) {
	const to = path.join(outDir, 'assets', asset.to);
	fs.mkdirSync(path.dirname(to), { recursive: true });
	fs.copyFileSync(asset.from, to);
}
console.log(`built-ins: ${extensions.length} extensions, ${(textBytes / 1024).toFixed(0)} KiB text, ${assets.length} assets`);
console.log('  ' + extensions.map(e => e.name).join(' '));

// --- Monarch grammars -------------------------------------------------------------------------
const monarchSrc = path.join(root, 'upstream/monaco-editor/src/languages/definitions');
const monarchOut = path.join(root, 'src/perrycode/languages/monarch');
fs.rmSync(monarchOut, { recursive: true, force: true });
fs.mkdirSync(monarchOut, { recursive: true });
const grammars = [];
for (const name of fs.readdirSync(monarchSrc).sort()) {
	const file = path.join(monarchSrc, name, `${name}.ts`);
	if (!fs.existsSync(file)) { continue; }
	let text = fs.readFileSync(file, 'utf8');
	text = text.replace(/import (type )?\{ languages \} from '\.\.\/\.\.\/\.\.\/editor';/, `import $1{ languages } from '../monaco.js';`);
	text = text.replace(/from '\.\.\/(\w[\w-]*)\/\1';/g, `from './$1.js';`);
	if (/from '\.\.\//.test(text.replace(`'../monaco.js'`, ''))) { console.warn(`  skipped monarch ${name}: unexpected import`); continue; }
	fs.writeFileSync(path.join(monarchOut, `${name}.ts`), text);
	grammars.push(name);
}
console.log(`monarch: ${grammars.length} grammars`);
