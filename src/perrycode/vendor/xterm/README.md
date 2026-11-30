# xterm.js (vendored)

ESM builds (`lib/*.mjs`) copied unchanged from npm, for the terminal feature
(`src/perrycode/features/terminal/workbench.ts` imports them statically). MIT, see LICENSE.

| File | Package |
|---|---|
| xterm.mjs | @xterm/xterm 6.1.0-beta.337 |
| addon-clipboard.mjs | @xterm/addon-clipboard 0.3.0-beta.335 |
| addon-progress.mjs | @xterm/addon-progress 0.3.0-beta.331 |
| addon-search.mjs | @xterm/addon-search 0.17.0-beta.331 |
| addon-serialize.mjs | @xterm/addon-serialize 0.15.0-beta.331 |
| addon-unicode11.mjs | @xterm/addon-unicode11 0.10.0-beta.331 |
| addon-webgl.mjs | @xterm/addon-webgl 0.20.0-beta.330 |

These are the versions VS Code 1.148.0's package.json asks for. To update: `npm pack` each
package at the version upstream's package.json names and copy `package/lib/<name>.mjs` here.
