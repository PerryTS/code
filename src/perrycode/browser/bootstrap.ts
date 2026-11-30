/*---------------------------------------------------------------------------------------------
 *  Must be the first import of the renderer: upstream modules resolve runtime resources
 *  (FileAccess.asBrowserUri) against this root while they are being evaluated.
 *--------------------------------------------------------------------------------------------*/

(globalThis as { _VSCODE_FILE_ROOT?: string })._VSCODE_FILE_ROOT = new URL('.', globalThis.location.href).toString();

performance.mark('code/didStartRenderer');
performance.mark('code/willLoadWorkbenchMain');

export { };
