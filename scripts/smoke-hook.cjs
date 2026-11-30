// Loaded inside the Electron main process by scripts/smoke.mjs (PERRYCODE_SMOKE).
// Records renderer console output, optionally runs a scenario in the page, takes a screenshot.
const fs = require('fs');
const path = require('path');

module.exports = function (window, app) {
	const outDir = process.env.PERRYCODE_SMOKE_OUT;
	const scenario = process.env.PERRYCODE_SMOKE_SCENARIO;
	const settleMs = Number(process.env.PERRYCODE_SMOKE_SETTLE || 2500);
	const timeoutMs = Number(process.env.PERRYCODE_SMOKE_TIMEOUT || 60000);
	fs.mkdirSync(outDir, { recursive: true });
	const log = [];
	// Console capture through the DevTools protocol: unlike 'console-message' it gives the
	// stack of logged Error objects and of uncaught exceptions.
	const describe = arg => arg.type === 'string' ? arg.value : (arg.description ?? (arg.value !== undefined ? JSON.stringify(arg.value) : arg.type));
	try {
		window.webContents.debugger.attach('1.3');
		window.webContents.debugger.on('message', (_event, method, params) => {
			if (method === 'Runtime.consoleAPICalled') {
				const level = params.type === 'warning' ? 'warning' : params.type === 'error' || params.type === 'assert' ? 'error' : params.type === 'debug' ? 'debug' : 'info';
				log.push({ level, message: params.args.map(describe).join(' ') });
			} else if (method === 'Runtime.exceptionThrown') {
				const d = params.exceptionDetails;
				log.push({ level: 'error', message: `Uncaught ${d.exception?.description ?? d.text} (${d.url ?? ''}:${d.lineNumber})` });
			} else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
				log.push({ level: 'error', message: `${params.entry.text} ${params.entry.url ?? ''}` });
			}
		});
		window.webContents.debugger.sendCommand('Runtime.enable');
		window.webContents.debugger.sendCommand('Log.enable');
	} catch (error) {
		log.push({ level: 'error', message: `debugger attach failed ${error}` });
	}
	window.webContents.on('render-process-gone', (_e, details) => log.push({ level: 'error', message: `render-process-gone ${JSON.stringify(details)}` }));
	window.webContents.on('preload-error', (_e, p, error) => log.push({ level: 'error', message: `preload-error ${p} ${error}` }));

	let finished = false;
	const finish = async (result) => {
		if (finished) { return; }
		finished = true;
		try {
			const image = await window.webContents.capturePage();
			fs.writeFileSync(path.join(outDir, 'final.png'), image.toPNG());
		} catch (error) {
			log.push({ level: 'error', message: `capture failed ${error}` });
		}
		fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify({ result, log }, null, 1));
		// Scenarios may open more windows; with one of them alive app.exit() was seen to hang.
		const { BrowserWindow } = require('electron');
		for (const other of BrowserWindow.getAllWindows()) { other.destroy(); }
		setTimeout(() => process.exit(0), 3000).unref();
		app.exit(0);
	};
	setTimeout(() => finish({ ok: false, error: 'timeout' }), timeoutMs);

	// The scenario can ask for screenshots and real (trusted) input events.
	const { ipcMain } = require('electron');
	globalThis.__smoke = {
		shot: async name => {
			const image = await window.webContents.capturePage();
			fs.writeFileSync(path.join(outDir, `${name}.png`), image.toPNG());
		},
	};

	window.webContents.once('did-finish-load', async () => {
		try {
			await window.webContents.executeJavaScript(`new Promise(resolve => { const t = Date.now(); const poll = () => (globalThis.perrycodeReady || Date.now() - t > 30000) ? resolve() : setTimeout(poll, 50); poll(); })`);
			await new Promise(resolve => setTimeout(resolve, settleMs));
			let result = { ok: true };
			// Input events only reach the focused element of a focused page; a window started from a
			// background process is not always given focus by the OS.
			app.focus({ steal: true });
			window.show();
			window.focus();
			window.webContents.focus();
			await new Promise(resolve => setTimeout(resolve, 300));
			if (scenario) {
				const steps = require(scenario);
				const page = {
					eval: code => window.webContents.executeJavaScript(code, true),
					shot: globalThis.__smoke.shot,
					wait: ms => new Promise(resolve => setTimeout(resolve, ms)),
					key: async (keyCode, modifiers = []) => {
						window.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
						if (keyCode.length === 1 && !modifiers.some(m => m === 'meta' || m === 'control' || m === 'alt')) {
							window.webContents.sendInputEvent({ type: 'char', keyCode, modifiers });
						}
						window.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
						await new Promise(resolve => setTimeout(resolve, 30));
					},
					type: async text => {
						for (const ch of text) {
							window.webContents.sendInputEvent({ type: 'keyDown', keyCode: ch });
							window.webContents.sendInputEvent({ type: 'char', keyCode: ch });
							window.webContents.sendInputEvent({ type: 'keyUp', keyCode: ch });
							await new Promise(resolve => setTimeout(resolve, 15));
						}
					},
					click: async (x, y, clickCount = 1) => {
						window.webContents.sendInputEvent({ type: 'mouseMove', x, y });
						window.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount });
						window.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount });
						await new Promise(resolve => setTimeout(resolve, 80));
					},
					// Polls a page expression until it is truthy; fails the scenario after `timeout` ms.
					until: async (expression, timeout = 10000) => {
						const start = Date.now();
						for (;;) {
							const value = await window.webContents.executeJavaScript(expression, true);
							if (value) { return value; }
							if (Date.now() - start > timeout) { throw new Error(`timed out waiting for: ${expression}`); }
							await new Promise(resolve => setTimeout(resolve, 100));
						}
					},
					log: message => log.push({ level: 'scenario', message: String(message) }),
				};
				result = { ok: true, value: await steps(page) };
			}
			await finish(result);
		} catch (error) {
			await finish({ ok: false, error: String(error && error.stack || error) });
		}
	});
};
