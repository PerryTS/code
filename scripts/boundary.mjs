// Lists every import edge from a kept module into an unwanted area, with the imported names.
//   node scripts/boundary.mjs <regex of unwanted paths> [--names]
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const meta = JSON.parse(fs.readFileSync(path.join(root, 'out', 'meta', process.env.META ?? 'workbench.json'), 'utf8'));
const out = Object.entries(meta.outputs).find(([k]) => k.endsWith('.js'))[1];
const unwanted = new RegExp(process.argv[2]);
const norm = p => p.replace(/^upstream\/vscode\/src\//, 'src/');
const rows = [];
for (const [file, info] of Object.entries(meta.inputs)) {
	if (unwanted.test(file) || !(file in out.inputs)) { continue; }
	const text = fs.readFileSync(path.join(root, file), 'utf8');
	for (const imp of info.imports) {
		if (imp.external || !unwanted.test(imp.path) || !(imp.path in out.inputs)) { continue; }
		const base = path.basename(imp.path).replace(/\.ts$/, '.js');
		const re = new RegExp(`import\\s+(type\\s+)?([^;]*?)\\s+from\\s+'[^']*/${base.replace(/\./g, '\\.')}'`, 'g');
		const names = [];
		for (const m of text.matchAll(re)) { if (!m[1]) { names.push(m[2].replace(/\s+/g, ' ')); } }
		rows.push(`${norm(file)}\n      <- ${norm(imp.path)}  ${names.join(' ') || '(side effect / other)'}`);
	}
}
console.log(rows.sort().join('\n'));
console.log(`\n${rows.length} edges`);
