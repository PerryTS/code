// Classic look, host capabilities, New Window, and a feature module (Search Editor).
const mod = process.platform === 'darwin' ? 'meta' : 'control';
const quickInputOpen = `(() => { const w = document.querySelector('.quick-input-widget'); return !!w && w.style.display !== 'none'; })()`;
module.exports = async page => {
	const out = {};
	const fail = what => { throw new Error(`${what}: ${JSON.stringify(out)}`); };

	// classic look by default
	out.bodyClass = await page.eval(`document.querySelector('.monaco-workbench').className`);
	out.menus = await page.eval(`[...document.querySelectorAll('.part.titlebar .menubar .menubar-menu-button')].map(e => e.getAttribute('aria-label'))`);
	out.accountsButton = await page.eval(`!!document.querySelector('.part.activitybar .codicon-accounts-view-bar-icon')`);
	if (/floating-panels|modern-ui/.test(out.bodyClass)) { fail('modern UI is on'); }
	if (!/dark_modern/.test(out.bodyClass)) { fail('default theme is not Dark Modern'); }
	if (!['File', 'Edit', 'Selection', 'View', 'Go', 'Help'].every(menu => out.menus.includes(menu))) { fail('classic menu bar missing'); }
	if (out.accountsButton) { fail('accounts button visible'); }

	// host capabilities
	out.host = await page.eval(`({ dialogs: typeof window.perrycode?.dialogs?.showOpenDialog, windows: typeof window.perrycode?.windows?.openWindow, inset: window.perrycode?.titleBarInsetLeft })`);
	if (out.host.dialogs !== 'function' || out.host.windows !== 'function') { fail('host capabilities missing'); }

	// Search Editor (feature module): command palette -> query -> results in an editor tab
	await page.key('p', [mod, 'shift']); await page.until(quickInputOpen);
	await page.type('New Search Editor'); await page.wait(800);
	out.searchEditorCommand = await page.eval(`[...document.querySelectorAll('.quick-input-widget .monaco-list-row')].map(r => r.getAttribute('aria-label'))[0]`);
	await page.key('Enter'); await page.wait(700);
	if (await page.eval(quickInputOpen)) { await page.key('Enter'); } // the first Enter can arrive before the list settles
	await page.until(`[...document.querySelectorAll('.tabs-container .tab .label-name')].some(e => /Search/.test(e.textContent))`);
	await page.wait(500);
	await page.type('greeting'); await page.key('Enter');
	await page.until(`/2\\s+results/.test(document.querySelector('.search-editor .monaco-editor .view-lines')?.textContent ?? '')`, 15000);
	out.searchEditorText = await page.eval(`document.querySelector('.search-editor .monaco-editor .view-lines').textContent.slice(0, 120)`);
	out.tabs = await page.eval(`[...document.querySelectorAll('.tabs-container .tab .label-name')].map(e => e.textContent)`);
	await page.shot('search-editor');

	// New Window opens another window and leaves this one alone (it used to reload this one).
	// Last: the new window takes the OS focus, and with it the input events.
	await page.eval(`globalThis.__notReloaded = true`);
	await page.key('n', [mod, 'shift']);
	await page.wait(2500);
	out.sameWindowAfterNewWindow = await page.eval(`globalThis.__notReloaded === true`);
	if (!out.sameWindowAfterNewWindow) { fail('New Window reloaded the current window'); }

	return out;
};
