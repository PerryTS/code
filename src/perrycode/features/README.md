# Feature modules

A feature module brings one piece of upstream VS Code back into PerryCode (Search Editor, terminal,
source control, ...) as a self-contained unit that a build target can include or leave out.

```
features.json                      which features each target builds (desktop, ios, ...)
src/perrycode/features/<name>/
  feature.json                     description, stubs it lifts, other features it requires
  workbench.ts                     renderer part: imports upstream contributions, registers services
  main.ts      (optional)          host part, Electron main process: ipcMain handlers
  preload.ts   (optional)          host part, preload: the API the page sees as
                                   window.perrycode.features[<name>]
```

`npm run build -- --target ios` builds the `ios` feature set; the default is `desktop`. The build
turns the set into three generated modules (`perrycode:features/workbench|main|preload`, see
`scripts/build.mjs`), so a feature that is not in the target costs nothing: not a byte of its code
is in the bundle.

## The contract

- **`workbench.ts`** is imported after the core workbench and after `browser/nullServices.ts`, so a
  `registerSingleton` here replaces the "not available" service of the same id (for example the
  `NoTerminalService` that keeps kept code working while the terminal is out).
- **`lifts`** names upstream modules whose stub in `src/perrycode/stubs/vs/` must not apply while
  this feature is built. Stubs cut features out by replacing a module with the few exports kept
  code needs; the feature needs the real module. A target without the feature still gets the stub.
- **Host parts** follow the Feather rules (see `common/host.ts`): channel names are string
  literals prefixed `perrycode:<name>:`, arguments are plain data. `main.ts` default-exports a
  `FeatureHostRegistration`, `preload.ts` a `FeatureBridgeFactory` (`types.ts`).
- **Without its host part** (the iPad today, or a plain browser) a feature must degrade: read
  `getHostFeature('<name>')` and hide or disable what needs it instead of failing.
- Everything Perry forbids stays forbidden (`npm run perry:audit`): no eval, no `Function`, no
  WebAssembly, no run-time `import()`, no `Worker` from a Blob, no npm packages in the renderer.

## Adding a feature from upstream

1. Work against the full upstream tree: `npm run vendor -- --link` (`src/vs` becomes a symlink to
   `upstream/vscode/src/vs`; see the main README for the checkout).
2. Create `features/<name>/feature.json` and `workbench.ts` importing the upstream
   `*.contribution.ts`, and add `<name>` to the targets in `features.json`.
3. `npm run build`. Errors are stub exports that are missing or now wrong. For each stub that is
   in the way, either lift it (`lifts`) or, if the feature only needs one more export, add it.
   `node scripts/audit.mjs why contrib/<area>/` and `node scripts/boundary.mjs '<regex>'` show what
   the feature pulls in; cut large unwanted areas with new stubs rather than editing upstream.
4. `npm run perry:audit`. Typical offenders and their fixes:
   - `importAMDNodeModule(...)` of an npm module: vendor the package's ESM build under
     `src/perrycode/vendor/`, import it statically in `workbench.ts` and hand it to
     `registerStaticNodeModule(name, path, module)` from `vs/amdX` (a stub): upstream's call then
     returns it. Other `import(...)`: replace the loading module with a stub that imports statically.
   - web workers: run the worker code in-process behind the same protocol (see
     `browser/inProcessWorkerService.ts`).
   - `new Function` / eval in a dependency: patch or replace that code path.
5. `node scripts/smoke.mjs --scenario scripts/scenarios/missing.cjs && node scripts/service-usage.mjs`
   lists services the new code injects that nobody provides: register real ones in
   `workbench.ts`, or "not available" ones if the feature can live without them.
6. If the feature needs the machine (processes, PTYs, sockets), add `main.ts` + `preload.ts`,
   using only `electron`, node built-ins, and packages Perry implements natively (today
   `node-pty`): Perry compiles the main process for Feather and loads no other native Node
   modules there. Such a package goes into `hostModules` in feature.json (kept out of the bundle)
   and into package.json `dependencies` (for Electron). Declare the API type next to them.
7. Add a scenario under `scripts/scenarios/` (and to `scripts/test.mjs`), then `npm test`.
8. `npm run vendor` copies exactly the upstream files the union of all targets uses into `src/vs`
   (originals for lifted stubs), checks every target builds from the vendored tree, and replaces
   the symlink. Commit `src/vs` with the feature.

## Worked example: `searchEditor`

The Search Editor needs nothing from the host. It was cut by two stubs
(`searchEditorActions.ts`, `searchEditorInput.ts`), which kept the Search view compiling. The
feature lifts both and imports `searchEditor.contribution.js`: about 110 KiB of bundle, and
"Open in editor" in the Search view works again.

## Worked example: `terminal`

The integrated terminal, from upstream `contrib/terminal` and 13 of its `terminalContrib` parts
(find, links, history, quick access, zoom, clipboard, accessibility, ...).

- **xterm.js** and six addons (search, unicode11, serialize, webgl, clipboard, progress) are
  vendored as ESM builds in `src/perrycode/vendor/xterm` and registered with
  `registerStaticNodeModule`; none uses eval, workers or WebAssembly. Left out: the image addon
  (WebAssembly) and ligatures (reads font files).
- **Backend** (`backend.ts`): upstream's desktop backend talks to a separate pty host process.
  PerryCode's implements `ITerminalBackend` over the host API in `api.ts`: one PTY per terminal,
  output batched, the foreground process name as the tab title, shell profiles found by the host
  (`/etc/shells`, or PowerShell/cmd/Git Bash on Windows). No persistence, no shell integration
  injection.
- **Host part** (`main.ts`): only the `node-pty` subset Perry's runtime implements natively
  (spawn, onData, onExit, write, resize, kill, process), so Feather compiles it unchanged.
  `hostModules: ["node-pty"]` keeps it out of the Electron bundle.
- **Cut from the core:** the terminal reaches into chat (attach to chat, context keys) and the
  startup timer (a blob Web Worker). Four new stubs (`chat/common/actions/chatContextKeys.ts`,
  `chat/browser/actions/chatContext.ts`, `chat/browser/attachments/chatContextPickService.ts`,
  `services/timer/browser/timerService.ts`), and `workbench.ts` registers "not available"
  services for terminal chat, tunnels, the timer and chat context picks.
- **Without the host part** (iPad, browser) the backend is not registered and the terminal
  commands stay disabled. The `ios` target leaves the feature out altogether.
- Bundle: about +2.2 MB unminified. Scenario: `scripts/scenarios/terminal.cjs`.

## Next candidates and what they need

| Feature | Renderer | Host | Notes |
|---|---|---|---|
| Source control (git) | `contrib/scm` views + a git provider written for PerryCode (upstream's is an extension) | `exec` of `git` with arguments, cwd and stdout/stderr capture (`child_process`, which Perry implements) | Desktop only, like the terminal. |
| Terminal shell integration | inject upstream's `shellIntegration-*.sh` scripts on spawn (args/env, as `platform/terminal/node/terminalEnvironment.ts` does) | the scripts as files the shell can read | Brings command decorations, sticky scroll, suggest, quick fixes. |
| Local history / Timeline | `contrib/localHistory`, `contrib/timeline` | none (working copy history service is already in) | Works on iOS too. |
| Outline, breadcrumbs symbols | already present | none | Useless without language intelligence (no extension host). |
| Markdown preview | needs webviews or a renderer-side previewer | none | Upstream's is an extension + webview. |
