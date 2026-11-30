// Prints the transitive closure size (KiB in output) of the given modules (substring match).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const meta = JSON.parse(fs.readFileSync(path.join(root, 'out', 'meta', process.env.META ?? 'workbench.json'), 'utf8'));
const out = Object.entries(meta.outputs).find(([k]) => k.endsWith('.js'))[1];
for (const arg of process.argv.slice(2)) {
	for (const start of Object.keys(meta.inputs).filter(k => k.endsWith(arg))) {
		const seen = new Set([start]); const q = [start]; let bytes = 0;
		while (q.length) { const c = q.pop(); bytes += out.inputs[c]?.bytesInOutput ?? 0; for (const i of meta.inputs[c]?.imports ?? []) { if (!i.external && !seen.has(i.path)) { seen.add(i.path); q.push(i.path); } } }
		console.log(`${(bytes / 1024).toFixed(0).padStart(7)} KiB ${String(seen.size).padStart(5)} mods  self ${((out.inputs[start]?.bytesInOutput ?? 0) / 1024).toFixed(1)}  ${start.replace('upstream/vscode/', '')}`);
	}
}
