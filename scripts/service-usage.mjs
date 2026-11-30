// For each service id that has no implementation (out/smoke/result.json from scenarios/missing.cjs),
// list the bundled modules that inject it. Ids nobody injects need no implementation.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const meta = JSON.parse(fs.readFileSync(path.join(root, 'out/meta/workbench.json'), 'utf8'));
const out = Object.entries(meta.outputs).find(([k]) => k.endsWith('.js'))[1];
const missing = new Set(JSON.parse(fs.readFileSync(path.join(root, 'out/smoke/result.json'), 'utf8')).result.value);
const stubsRoot = path.join(root, 'src/perrycode/stubs');
const vsReal = fs.realpathSync(path.join(root, 'src/vs'));
const sources = new Map();
for (const file of Object.keys(out.inputs)) {
	if (!/\.ts$/.test(file)) { continue; }
	const abs = path.join(root, file);
	const stub = abs.startsWith(vsReal) ? path.join(stubsRoot, 'vs', path.relative(vsReal, abs)) : undefined;
	sources.set(file.replace('upstream/vscode/src/', 'src/'), fs.readFileSync(stub && fs.existsSync(stub) ? stub : abs, 'utf8'));
}
const idents = new Map(); // service name -> identifier
for (const text of sources.values()) {
	for (const m of text.matchAll(/export const (\w+)\s*=\s*(?:refineServiceDecorator<[^>]*>\(\w+\)|createDecorator<[^>]*>\(\s*'([^']+)'\s*\))/g)) {
		if (m[2] && missing.has(m[2])) { idents.set(m[2], m[1]); }
	}
}
for (const name of [...missing].sort()) {
	const ident = idents.get(name);
	if (!ident) { console.log(`${name}: (decorator not found)`); continue; }
	const users = [];
	const re = new RegExp(`@${ident}\\b|\\.get\\(${ident}\\)|\\[${ident},|\\b${ident}\\)`);
	for (const [file, text] of sources) { if (re.test(text)) { users.push(file.replace('src/vs/', '')); } }
	console.log(`${name} (${ident}): ${users.length ? users.slice(0, 6).join(', ') + (users.length > 6 ? ` +${users.length - 6}` : '') : '-- unused'}`);
}
