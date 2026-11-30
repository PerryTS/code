// Builds nothing; verifies what is in dist/: Perry audit + Electron scenarios on a scratch copy of the
// fixture workspace (the scenarios edit files).
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const node = (...args) => spawnSync(process.execPath, args, { stdio: 'inherit', cwd: root }).status === 0;
let ok = node('scripts/perry-audit.mjs');
for (const scenario of ['basic', 'features', 'workbench', 'terminal']) {
	const workspace = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'perrycode-test-')), 'ws');
	fs.cpSync(path.join(root, 'test/fixture-workspace'), workspace, { recursive: true });
	console.log(`\n--- scenario ${scenario}`);
	ok = node('scripts/smoke.mjs', '--folder', workspace, '--scenario', `scripts/scenarios/${scenario}.cjs`, '--out', path.join(root, 'out', `smoke-${scenario}`)) && ok;
}
console.log(ok ? '\nall checks passed' : '\nFAILED');
process.exit(ok ? 0 : 1);
