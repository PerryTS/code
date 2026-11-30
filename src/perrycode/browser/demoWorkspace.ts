/*---------------------------------------------------------------------------------------------
 *  In-memory sample workspace used when there is no host bridge (plain browser / renderer-only
 *  bring-up): the workbench is usable and testable without any disk access.
 *--------------------------------------------------------------------------------------------*/

import { VSBuffer } from '../../vs/base/common/buffer.js';
import { URI } from '../../vs/base/common/uri.js';
import { IFileService } from '../../vs/platform/files/common/files.js';

const files: Record<string, string> = {
	'/workspace/README.md': '# PerryCode demo workspace\n\nThis workspace lives in memory. Start PerryCode with a host bridge to edit real files.\n\n- `src/main.ts` TypeScript\n- `src/styles.css` CSS\n- `data/config.json` JSON\n',
	'/workspace/src/main.ts': 'interface Task {\n\tid: number;\n\ttitle: string;\n\tdone: boolean;\n}\n\nconst tasks: Task[] = [];\n\nexport function addTask(title: string): Task {\n\tconst task = { id: tasks.length + 1, title, done: false };\n\ttasks.push(task);\n\treturn task;\n}\n\nexport function summary(): string {\n\tconst open = tasks.filter(task => !task.done).length;\n\treturn `${open} of ${tasks.length} tasks open`;\n}\n\n// TODO: persist tasks\nconsole.log(summary());\n',
	'/workspace/src/util.js': 'export function debounce(fn, wait = 100) {\n\tlet timer = null;\n\treturn (...args) => {\n\t\tclearTimeout(timer);\n\t\ttimer = setTimeout(() => fn(...args), wait);\n\t};\n}\n',
	'/workspace/src/styles.css': ':root {\n\t--accent: #0078d4;\n}\n\nbody {\n\tmargin: 0;\n\tfont-family: system-ui, sans-serif;\n\tcolor: var(--accent);\n}\n',
	'/workspace/src/index.html': '<!DOCTYPE html>\n<html>\n\t<head>\n\t\t<meta charset="utf-8">\n\t\t<title>Demo</title>\n\t\t<link rel="stylesheet" href="styles.css">\n\t</head>\n\t<body>\n\t\t<h1 class="title">Hello</h1>\n\t\t<script type="module" src="main.js"></script>\n\t</body>\n</html>\n',
	'/workspace/data/config.json': '{\n\t"name": "demo",\n\t"version": 1,\n\t"features": ["explorer", "search", "editor"],\n\t"nested": { "enabled": true, "ratio": 0.5 }\n}\n',
	'/workspace/scripts/build.py': 'import sys\n\n\ndef main(argv: list[str]) -> int:\n    """Pretend to build something."""\n    for index, arg in enumerate(argv):\n        print(f"{index}: {arg}")\n    return 0\n\n\nif __name__ == "__main__":\n    sys.exit(main(sys.argv))\n',
};

export async function populateDemoWorkspace(fileService: IFileService): Promise<void> {
	for (const [path, content] of Object.entries(files)) {
		await fileService.writeFile(URI.file(path), VSBuffer.fromString(content));
	}
}
