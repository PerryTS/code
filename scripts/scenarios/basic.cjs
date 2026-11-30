// Explorer -> quick open -> editor with syntax colors, using real input events.
const mod = process.platform === 'darwin' ? 'meta' : 'control';
module.exports = async page => {
	await page.key('e', [mod, 'shift']);
	await page.until(`!!document.querySelector('.explorer-folders-view .monaco-list-row')`);
	const explorer = await page.eval(`[...document.querySelectorAll('.explorer-folders-view .monaco-list-row')].map(r => r.getAttribute('aria-label'))`);
	await page.shot('1-explorer');
	await page.key('p', [mod]);
	await page.until(`(() => { const w = document.querySelector('.quick-input-widget'); return !!w && w.style.display !== 'none'; })()`);
	await page.type('main.ts');
	await page.until(`[...document.querySelectorAll('.quick-input-widget .monaco-list-row')].some(r => /main\\.ts/.test(r.getAttribute('aria-label') ?? ''))`);
	await page.shot('2-quickopen');
	await page.wait(400);
	await page.key('Enter');
	await page.wait(700);
	if (await page.eval(`(() => { const w = document.querySelector('.quick-input-widget'); return !!w && w.style.display !== 'none'; })()`)) { await page.key('Enter'); }
	await page.until(`[...document.querySelectorAll('.tabs-container .tab .label-name')].some(e => e.textContent === 'main.ts')`);
	// colored tokens appear once the grammar is compiled and the first lines are tokenized
	await page.until(`new Set([...document.querySelectorAll('.monaco-editor .view-line span span')].map(e => e.className.split(' ')[0])).size >= 4`);
	await page.shot('3-editor');
	return {
		explorer,
		tabs: await page.eval(`[...document.querySelectorAll('.tabs-container .tab .label-name')].map(e => e.textContent)`),
		language: await page.eval(`document.querySelector('.statusbar-item[id="status.editor.mode"]')?.textContent`),
		tokenClasses: await page.eval(`[...new Set([...document.querySelectorAll('.monaco-editor .view-line span span')].map(e => e.className.split(' ')[0]))]`),
		fileIcons: await page.eval(`document.querySelectorAll('.explorer-folders-view .file-icon').length`),
	};
};
