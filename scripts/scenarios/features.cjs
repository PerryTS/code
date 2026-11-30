// Edit + save, find in files, command palette, settings editor, theme switch.
const fs = require('fs');
const path = require('path');
const mod = process.platform === 'darwin' ? 'meta' : 'control';
module.exports = async page => {
	const out = {};
	const folder = process.argv.find(a => a.endsWith('ws')) ?? process.argv[process.argv.length - 1];
	// open file through quick open, type, save
	const quickOpen = `(() => { const w = document.querySelector('.quick-input-widget'); return !!w && w.style.display !== 'none'; })()`;
	await page.key('p', [mod]); await page.until(quickOpen);
	await page.type('main.ts');
	await page.until(`[...document.querySelectorAll('.quick-input-widget .monaco-list-row')].some(r => /main\\.ts/.test(r.getAttribute('aria-label') ?? ''))`);
	await page.wait(400);
	await page.key('Enter');
	await page.wait(700);
	if (await page.eval(`(() => { const w = document.querySelector('.quick-input-widget'); return !!w && w.style.display !== 'none'; })()`)) { await page.key('Enter'); }
	await page.until(`!!document.querySelector('.tabs-container .tab') && !!document.querySelector('.monaco-editor .view-line')`);
	await page.wait(500);
	await page.click(900, 600); await page.wait(200);
	await page.type('// edited by smoke'); await page.wait(500);
	out.dirty = await page.eval(`!!document.querySelector('.tab.dirty')`);
	await page.key('s', [mod]);
	await page.until(`!document.querySelector('.tab.dirty')`);
	out.savedDirty = false;
	out.onDisk = fs.readFileSync(path.join(folder, 'src/main.ts'), 'utf8').includes('// edited by smoke');
	if (!out.dirty || !out.onDisk) { throw new Error('edit + save failed: ' + JSON.stringify(out)); }
	// find in files
	await page.key('f', [mod, 'shift']); await page.wait(900);
	await page.type('greeting'); await page.key('Enter');
	await page.until(`/result/.test(document.querySelector('.search-view .messages')?.textContent ?? '')`);
	out.searchMessage = await page.eval(`document.querySelector('.search-view .messages')?.textContent`);
	out.searchRows = await page.eval(`[...document.querySelectorAll('.search-view .monaco-list-row')].map(r => r.textContent.trim().slice(0, 60))`);
	await page.shot('4-search');
	// command palette
	await page.key('p', [mod, 'shift']); await page.wait(500);
	await page.type('Toggle Word Wrap'); await page.wait(800);
	out.paletteRows = await page.eval(`[...document.querySelectorAll('.quick-input-widget .monaco-list-row')].slice(0, 2).map(r => r.getAttribute('aria-label'))`);
	await page.key('Escape'); await page.wait(300);
	// color theme picker (Cmd+K Cmd+T)
	await page.key('k', [mod]); await page.key('t', [mod]); await page.wait(1200);
	out.themes = await page.eval(`[...document.querySelectorAll('.quick-input-widget .monaco-list-row')].map(r => r.getAttribute('aria-label')).slice(0, 40)`);
	await page.type('Dark Modern'); await page.wait(800); await page.key('Enter'); await page.wait(1500);
	out.bodyClass = await page.eval(`document.querySelector('.monaco-workbench')?.className`);
	await page.shot('5-dark');
	await page.key('Escape'); await page.wait(300);
	// settings editor
	await page.key(',', [mod]); await page.wait(2500);
	out.settingsTabs = await page.eval(`[...document.querySelectorAll('.tabs-container .tab .label-name')].map(e => e.textContent)`);
	out.settingsRows = await page.eval(`document.querySelectorAll('.settings-editor .setting-item').length`);
	await page.shot('6-settings');
	if (!/2 results in 1 file/.test(out.searchMessage) || !/vs-dark/.test(out.bodyClass) || out.themes.length < 10) { throw new Error('feature check failed: ' + JSON.stringify(out)); }
	return out;
};
