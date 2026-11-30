// Launches the built app in Electron, records console output and a screenshot, prints a summary.
//
//   node scripts/smoke.mjs [--folder <dir>] [--scenario <file.cjs>] [--out <dir>] [--verbose]
//
// Exit code 1 when the page logged an error or the scenario failed.
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const argv = process.argv.slice(2);
const opt = name => { const i = argv.indexOf(name); return i === -1 ? undefined : argv[i + 1]; };
const outDir = path.resolve(opt('--out') ?? path.join(root, 'out', 'smoke'));
const scenario = opt('--scenario');
const folder = opt('--folder');
const userData = opt('--user-data') ?? fs.mkdtempSync(path.join(os.tmpdir(), 'perrycode-smoke-'));

fs.rmSync(outDir, { recursive: true, force: true });
const electron = path.join(root, 'node_modules', '.bin', 'electron');
const run = spawnSync(electron, [root, ...(folder ? [path.resolve(folder)] : [])], {
	env: {
		...process.env,
		PERRYCODE_SMOKE: path.join(root, 'scripts', 'smoke-hook.cjs'),
		PERRYCODE_SMOKE_OUT: outDir,
		PERRYCODE_SMOKE_SCENARIO: scenario ? path.resolve(scenario) : '',
		PERRYCODE_USER_DATA: userData,
	},
	encoding: 'utf8',
	timeout: 120000,
});
if (!fs.existsSync(path.join(outDir, 'result.json'))) {
	console.error('no result written\n' + run.stdout + run.stderr);
	process.exit(2);
}
const { result, log } = JSON.parse(fs.readFileSync(path.join(outDir, 'result.json'), 'utf8'));
const errors = log.filter(entry => entry.level === 'error');
const shown = argv.includes('--verbose') ? log : log.filter(entry => entry.level === 'error' || entry.level === 'warning' || entry.level === 'scenario');
const seen = new Map();
for (const entry of shown) {
	const key = `[${entry.level}] ${String(entry.message).slice(0, 1500)}`;
	seen.set(key, (seen.get(key) ?? 0) + 1);
}
for (const [line, count] of seen) { console.log(count > 1 ? `${line}  (x${count})` : line); }
console.log(`\nresult: ${JSON.stringify(result)}\nerrors: ${errors.length}, screenshot: ${path.join(outDir, 'final.png')}`);
process.exit(result.ok && errors.length === 0 ? 0 : 1);
