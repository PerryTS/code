// Reports what is inside the bundle (by source area) and why a module is included.
//   node scripts/audit.mjs                 size by area
//   node scripts/audit.mjs why <substring> shortest import chain from the entry to matching modules
//   node scripts/audit.mjs list <substring> list matching inputs
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const meta = JSON.parse(fs.readFileSync(path.join(root, 'out', 'meta', process.env.META ?? 'workbench.json'), 'utf8'));
const out = Object.entries(meta.outputs).find(([k]) => k.endsWith('.js'))[1];
const norm = p => p.replace(/^upstream\/vscode\/src\//, 'src/');
const [cmd, arg] = process.argv.slice(2);

if (cmd === 'why' || cmd === 'list') {
	const inputs = meta.inputs;
	if (cmd === 'list') {
		for (const k of Object.keys(inputs)) { if (norm(k).includes(arg)) { console.log(norm(k), out.inputs[k]?.bytesInOutput ?? 0); } }
		process.exit(0);
	}
	const entry = Object.values(meta.outputs).find(o => o.entryPoint).entryPoint;
	// Modules that have a stub are leaves: their upstream imports are not part of the product.
	const stubbed = file => process.env.META === 'nostubs.json' && fs.existsSync(path.join(root, 'src/perrycode/stubs', norm(file).replace(/^src\//, '')));
	const prev = new Map([[entry, null]]);
	const queue = [entry];
	const hits = [];
	while (queue.length) {
		const cur = queue.shift();
		if (norm(cur).includes(arg) && cur !== entry) { hits.push(cur); continue; }
		if (stubbed(cur)) { continue; }
		for (const imp of inputs[cur]?.imports ?? []) {
			if (!imp.external && !prev.has(imp.path)) { prev.set(imp.path, cur); queue.push(imp.path); }
		}
	}
	const max = Number(process.env.MAX ?? 8);
	for (const hit of hits.slice(0, max)) {
		const chain = [];
		for (let c = hit; c; c = prev.get(c)) { chain.unshift(norm(c)); }
		console.log(chain.join('\n  -> ') + '\n');
	}
	console.log(`${hits.length} entry points into "${arg}"`);
	process.exit(0);
}

const depth = Number(process.env.DEPTH ?? 4);
const buckets = new Map();
let total = 0;
for (const [file, info] of Object.entries(out.inputs)) {
	const parts = norm(file).split('/');
	let key = parts.slice(0, Math.min(depth, parts.length - 1)).join('/');
	if (/^src\/vs\/workbench\/(contrib|services)$/.test(parts.slice(0, 4).join('/'))) { key = parts.slice(0, 5).join('/'); }
	const b = buckets.get(key) ?? { bytes: 0, files: 0 };
	b.bytes += info.bytesInOutput; b.files++;
	buckets.set(key, b);
	total += info.bytesInOutput;
}
const rows = [...buckets].sort((a, b) => b[1].bytes - a[1].bytes);
for (const [k, v] of rows.slice(0, Number(process.env.TOP ?? 60))) {
	console.log(`${(v.bytes / 1024).toFixed(0).padStart(7)} KiB ${String(v.files).padStart(5)} files  ${k}`);
}
console.log(`${(total / 1024).toFixed(0).padStart(7)} KiB ${String(Object.keys(out.inputs).length).padStart(5)} files  TOTAL`);
