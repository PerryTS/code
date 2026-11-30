// Integrated terminal (feature module): open, run commands in the host PTY, resize, exit, profiles.
// Skipped (ok, with a note) when the build's target does not include the terminal.
const mod = process.platform === 'darwin' ? 'meta' : 'control';
const quickInputOpen = `(() => { const w = document.querySelector('.quick-input-widget'); return !!w && w.style.display !== 'none'; })()`;
module.exports = async page => {
	const out = {};
	const fail = what => { throw new Error(`${what}: ${JSON.stringify(out)}`); };
	out.hasHostTerminal = await page.eval(`typeof window.perrycode?.features?.terminal?.spawn === 'function'`);
	if (!out.hasHostTerminal) {
		out.skipped = 'terminal is not in this build target';
		return out;
	}
	const folder = await page.eval(`window.perrycode.initialFolder`);
	const readFile = name => page.eval(`window.perrycode.fs.readFile(${JSON.stringify(`${folder}/${name}`)}).then(b => new TextDecoder().decode(b)).catch(() => '')`);
	const runCommand = async command => {
		await page.eval(`document.querySelector('.terminal-wrapper.active .xterm-helper-textarea')?.focus()`);
		await page.type(command);
		await page.key('Enter');
	};

	// Terminal: Create New Terminal (command palette)
	await page.key('p', [mod, 'shift']); await page.until(quickInputOpen);
	await page.wait(500);
	await page.type('Terminal: Create New Terminal');
	const rows = `[...document.querySelectorAll('.quick-input-widget .monaco-list-row')]`;
	await page.until(`${rows}.some(r => /^Terminal: Create New Terminal(,|$)/.test(r.getAttribute('aria-label')))`);
	out.command = await page.eval(`${rows}.find(r => /^Terminal: Create New Terminal(,|$)/.test(r.getAttribute('aria-label'))).getAttribute('aria-label')`);
	await page.eval(`${rows}.find(r => /^Terminal: Create New Terminal(,|$)/.test(r.getAttribute('aria-label'))).click()`);
	await page.until(`!!document.querySelector('.terminal-wrapper .xterm .xterm-screen')`, 15000);
	await page.wait(1500); // shell startup

	// The PTY runs in the workspace folder and sees the terminal's size.
	await runCommand(`echo "perry$((6*7)) $(pwd)" > out-echo.txt; stty size > out-size.txt`);
	await page.until(`window.perrycode.fs.readFile(${JSON.stringify(`${folder}/out-size.txt`)}).then(b => b.length > 0, () => false)`, 10000);
	await page.wait(300);
	out.echo = (await readFile('out-echo.txt')).trim();
	out.size = (await readFile('out-size.txt')).trim();
	if (out.echo !== `perry42 ${folder}`) { fail('command output wrong'); }
	if (!/^\d+ \d+$/.test(out.size) || out.size.split(' ').some(n => Number(n) < 5)) { fail('pty size wrong'); }
	out.renderer = await page.eval(`document.querySelector('.terminal-wrapper .xterm-screen canvas') ? 'webgl' : document.querySelector('.terminal-wrapper .xterm-rows') ? 'dom' : 'none'`);
	out.tabTitle = await page.eval(`[...document.querySelectorAll('.terminal-tabs-entry .label-name, .single-terminal-tab, .pane-header .title')].map(e => e.textContent.trim()).filter(Boolean)`);
	await page.shot('terminal');

	// Profiles come from the host (shells found on this machine).
	out.profiles = await page.eval(`window.perrycode.features.terminal.info().then(i => i.profiles.map(p => p.name))`);
	if (!out.profiles.length) { fail('no shell profiles'); }

	// `exit` ends the process; the terminal goes away (terminal.integrated.hideOnLastClosed etc.).
	out.terminalsBefore = await page.eval(`document.querySelectorAll('.terminal-wrapper').length`);
	await runCommand('exit');
	await page.until(`document.querySelectorAll('.terminal-wrapper').length < ${out.terminalsBefore}`, 10000);
	out.terminalsAfter = await page.eval(`document.querySelectorAll('.terminal-wrapper').length`);
	return out;
};
