// Runs `perry check` over the built renderer bundle and summarizes the result.
// The bundle is copied to a temporary .ts file because `perry check` only looks at TypeScript inputs.
// Stock Perry does not know browser globals; those warnings are listed as the host surface the
// bundle expects (Perry Feather's Blink host provides them).
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perrycode-check-'));
const input = path.join(dir, 'workbench.ts');
fs.copyFileSync(path.join(root, 'dist/workbench.js'), input);
const started = Date.now();
const run = spawnSync(process.env.PERRY ?? 'perry', ['check', input, '--format', 'json'], { encoding: 'utf8', maxBuffer: 1 << 28 });
fs.rmSync(dir, { recursive: true, force: true });
if (run.error) {
	console.error(`could not run perry: ${run.error.message}`);
	process.exit(2);
}
const globals = new Map();
const other = [];
for (const line of run.stderr.split('\n')) {
	const match = /unknown identifier '([^']+)'/.exec(line);
	if (match) { globals.set(match[1], (globals.get(match[1]) ?? 0) + 1); } else if (line.trim()) { other.push(line.trim().replace(input, 'workbench.js')); }
}
let summary;
try { summary = JSON.parse(run.stdout.trim().split('\n').pop()); } catch { summary = { raw: run.stdout.slice(0, 2000) }; }
console.log(`perry check: ${JSON.stringify(summary)}  (${((Date.now() - started) / 1000).toFixed(1)} s)`);
console.log(`host globals the bundle expects (${globals.size}): ${[...globals.keys()].sort().join(', ')}`);
if (other.length) {
	console.log(`other diagnostics (${other.length}):`);
	for (const line of [...new Set(other)].slice(0, 40)) { console.log('  ' + line.slice(0, 300)); }
}
process.exit(summary.success && !summary.errors ? 0 : 1);
