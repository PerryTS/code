// Perry-friendliness audit of the built renderer bundle.
//
// Perry Feather compiles the bundle ahead of time: there is no JS VM at run time, so nothing may
// create code from strings or load modules by a computed name, and there is no WebAssembly engine.
// This scans dist/workbench.js for such constructs and attributes each hit to its source module.
//
//   node scripts/perry-audit.mjs            exit 1 when a forbidden construct is present
//   node scripts/perry-audit.mjs --all      also print the informational findings
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const file = path.join(root, 'dist/workbench.js');
const lines = fs.readFileSync(file, 'utf8').split('\n');
const all = process.argv.includes('--all');

const forbidden = [
	['eval', /(^|[^.\w$])eval\s*\(/],
	['Function constructor', /new\s+Function\s*\(|(^|[^.\w$])Function\s*\(\s*['"`]/],
	['string timer', /set(?:Timeout|Interval)\s*\(\s*['"`]/],
	['WebAssembly', /\bWebAssembly\s*\./],
	['runtime import()', /(^|[^.\w$])(?<!async )import\s*\((?![^)]*\)\s*\{\s*$)/],
	['Worker', /new\s+(?:Shared)?Worker\s*\(/],
	['importScripts', /(^|[^.\w$'"])importScripts\s*\(/],
	['document.write', /document\.write(?:ln)?\s*\(/],
	['script injection', /createElement\(\s*['"]script['"]\s*\)/],
	['service worker', /serviceWorker\s*\.\s*register/],
	['javascript: URL', /['"`]javascript:/],
];
const informational = [
	// `(function () { ... }).toString()` ships source text to a worker; `uri.with({ ... }).toString()` is fine. Review by hand.
	['}).toString() (review: function source text?)', /^\s*\}\)\.toString\(\);?\s*$|Function\.prototype\.toString/],
	['Proxy', /new\s+Proxy\s*\(/],
	['with statement', /(^|[;{}\s])with \(/],
	['FinalizationRegistry', /new\s+FinalizationRegistry\s*\(/],
	['WeakRef', /new\s+WeakRef\s*\(/],
	['Atomics / SharedArrayBuffer', /\bAtomics\.|new\s+SharedArrayBuffer/],
	['IndexedDB', /indexedDB\.open\s*\(/],
	['fetch', /(^|[^.\w$])fetch\s*\(/],
	['XMLHttpRequest', /new\s+XMLHttpRequest/],
	['WebSocket', /new\s+WebSocket\s*\(/],
	['Blob URL', /createObjectURL\s*\(/],
	['iframe', /createElement\(\s*['"]iframe['"]\s*\)/],
];

let moduleName = '(prelude)';
let inBlockComment = false;
const hits = new Map();
const add = (kind, name, n, text) => {
	const key = `${kind}\u0000${name}`;
	const entry = hits.get(key) ?? { kind, name, module: new Map() };
	const list = entry.module.get(moduleName) ?? [];
	list.push(`${n + 1}: ${text.trim().slice(0, 140)}`);
	entry.module.set(moduleName, list);
	hits.set(key, entry);
};

for (let n = 0; n < lines.length; n++) {
	const line = lines[n];
	const marker = /^\/\/ ((?:upstream\/vscode\/)?src\/\S+\.(?:ts|js|json))$/.exec(line);
	if (marker) { moduleName = marker[1].replace('upstream/vscode/', ''); continue; }
	const trimmed = line.trim();
	if (inBlockComment) { if (trimmed.includes('*/')) { inBlockComment = false; } continue; }
	if (trimmed.startsWith('/*') && !trimmed.includes('*/')) { inBlockComment = true; continue; }
	if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) { continue; }
	for (const [name, re] of forbidden) { if (re.test(line)) { add('forbidden', name, n, line); } }
	for (const [name, re] of informational) { if (re.test(line)) { add('info', name, n, line); } }
}

let failures = 0;
for (const entry of hits.values()) {
	if (entry.kind === 'info' && !all) { continue; }
	const count = [...entry.module.values()].reduce((sum, list) => sum + list.length, 0);
	if (entry.kind === 'forbidden') { failures += count; }
	console.log(`\n[${entry.kind}] ${entry.name}: ${count}`);
	for (const [mod, list] of entry.module) {
		console.log(`  ${mod}`);
		for (const item of list.slice(0, all ? 20 : 4)) { console.log(`      ${item}`); }
	}
}
const infoCount = [...hits.values()].filter(e => e.kind === 'info').length;
console.log(`\n${failures === 0 ? 'OK' : 'FAIL'}: ${failures} forbidden construct(s), ${infoCount} informational categories${all ? '' : ' (use --all to list)'}`);
process.exit(failures ? 1 : 0);
