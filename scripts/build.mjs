// PerryCode build: bundles the trimmed workbench straight from TypeScript with esbuild.
//
//   node scripts/build.mjs            development build (readable, source maps)
//   node scripts/build.mjs --minify   production build
//
// Output (dist/): index.html, workbench.js, workbench.css, media/*, main.cjs, preload.cjs
import * as esbuild from 'esbuild';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dist = path.join(root, 'dist');
const args = new Set(process.argv.slice(2));
const minify = args.has('--minify');
const noStubs = args.has('--no-stubs'); // diagnostics: graph of the untrimmed entry (see scripts/audit.mjs)
const metaDir = path.join(root, 'out', 'meta');
fs.mkdirSync(metaDir, { recursive: true });

const lock = JSON.parse(fs.readFileSync(path.join(root, 'upstream.lock.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const product = {
	...JSON.parse(fs.readFileSync(path.join(root, 'src/perrycode/product.json'), 'utf8')),
	version: lock.vscode.tag,
	perrycodeVersion: pkg.version,
	commit: lock.vscode.revision,
	date: new Date().toISOString(),
};

const tsconfigRaw = JSON.stringify({ compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false } });

const common = {
	bundle: true,
	target: ['es2024'],
	minify,
	treeShaking: true,
	sourcemap: minify ? false : 'linked',
	tsconfigRaw,
	logLevel: 'warning',
	logLimit: 0,
	metafile: true,
	absWorkingDir: root,
};

/** Bare package imports are a build error: the renderer must stay dependency free. */
const noPackagesPlugin = {
	name: 'no-packages',
	setup(build) {
		build.onResolve({ filter: /^[^./]/ }, args => {
			if (args.kind !== 'import-statement' && args.kind !== 'dynamic-import' && args.kind !== 'require-call') {
				return undefined;
			}
			return { errors: [{ text: `npm package import "${args.path}" is not allowed in the PerryCode renderer` }] };
		});
	}
};

/** Same placeholder upstream's build fills in (vs/platform/product/common/product.ts). */
const productPlugin = {
	name: 'product',
	setup(build) {
		build.onLoad({ filter: /platform[\\/]product[\\/]common[\\/]product\.ts$/ }, async args => {
			const contents = await fs.promises.readFile(args.path, 'utf8');
			const json = JSON.stringify(product);
			return { contents: contents.replace('/*BUILD->INSERT_PRODUCT_CONFIGURATION*/', () => json.substring(1, json.length - 1)), loader: 'ts' };
		});
	}
};

/**
 * Trim mechanism: a file under src/perrycode/stubs/vs/<path> replaces upstream src/vs/<path>.
 * The stub is loaded *as* the original module (same directory for relative imports), so kept
 * upstream files stay unmodified and a stub that misses an export fails the build.
 */
const vsRoot = fs.realpathSync(path.join(root, 'src/vs'));
const stubsRoot = path.join(root, 'src/perrycode/stubs/vs');
const stubsPlugin = {
	name: 'stubs',
	setup(build) {
		build.onLoad({ filter: /\.ts$/ }, async args => {
			if (!args.path.startsWith(vsRoot + path.sep)) { return undefined; }
			const stub = path.join(stubsRoot, path.relative(vsRoot, args.path));
			if (!fs.existsSync(stub)) { return undefined; }
			return { contents: await fs.promises.readFile(stub, 'utf8'), loader: 'ts', resolveDir: path.dirname(args.path), watchFiles: [stub] };
		});
	}
};

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

function report(result) {
	for (const [out, info] of Object.entries(result.metafile.outputs)) {
		if (!out.endsWith('.map') && !out.includes('/media/')) { console.log(`${out}  ${(info.bytes / 1024).toFixed(0)} KiB`); }
	}
}

// 1. renderer
const renderer = await esbuild.build({
	...common,
	format: 'esm',
	platform: 'browser',
	entryPoints: [{ in: 'src/perrycode/browser/main.ts', out: 'workbench' }],
	outdir: dist,
	loader: { '.ttf': 'file', '.svg': 'file', '.png': 'file', '.sh': 'text' },
	assetNames: 'media/[name]-[hash]',
	plugins: noStubs ? [noPackagesPlugin, productPlugin] : [noPackagesPlugin, stubsPlugin, productPlugin],
});
fs.writeFileSync(path.join(metaDir, noStubs ? 'nostubs.json' : 'workbench.json'), JSON.stringify(renderer.metafile));
report(renderer);

// 2. electron main + preload
const shell = await esbuild.build({
	...common,
	format: 'cjs',
	platform: 'node',
	sourcemap: false,
	external: ['electron'],
	entryPoints: [{ in: 'src/perrycode/electron/main.ts', out: 'main' }, { in: 'src/perrycode/electron/preload.ts', out: 'preload' }],
	outdir: dist,
	outExtension: { '.js': '.cjs' },
});
report(shell);

// 3. static files
fs.copyFileSync(path.join(root, 'src/perrycode/index.html'), path.join(dist, 'index.html'));
fs.cpSync(path.join(root, 'src/perrycode/builtin/assets'), path.join(dist, 'extensions'), { recursive: true });
