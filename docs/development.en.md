# WebGames developer guide

[简体中文](development.md) · English · [Project home](../README.en.md)

Follow the [initial build instructions](../README.en.md#development), then open `index.html` from the repository root. Run `npm run build` after changing TypeScript, SVGs or the bundle manifest. CSS changes only need a refresh. Run all commands below from the repository root. If PowerShell blocks `npm.ps1`, use `npm.cmd`.

## Choosing a test scope

| Task | Command | Coverage |
| --- | --- | --- |
| Type checking | `npm run check` | Generates SVG source and checks the app and both fixture tools. Leaves `dist/` unchanged |
| Full regression | `npm test` | Runs `npm run build` and then `node --test tests/*.test.cjs` |
| Routing and bundles | `node --test tests/catalog.test.cjs tests/shell.test.cjs tests/hint-bundles.test.cjs` | Catalog, navigation, loading, cancellation and hint dependencies |
| Canvas and text puzzles | `node --test tests/puzzle-start.test.cjs tests/puzzle-ui.test.cjs tests/deduction-ui.test.cjs` | Startup, input, saves, clocks and drawing |
| One engine | `node --test tests/fifteen.test.cjs` | Loads Fifteen from `dist/test/engines.js` |
| Generator reserves | `node --test tests/generator-fallbacks.test.cjs` | Checks deterministic results, uniqueness and reference answers with a zero retry budget |
| Extended seed sweep | `node tools/check-generators.mjs` | Runs the larger sample separately |
| Cube performance | `npm run bench:cube -- 20` | Reports worker loading, solving and client replay separately, with first-run and warm P50/P95 timings |
| Staging tools | `node --test tests/stage-pages.test.cjs` | Checks the output and destination safeguards in temporary directories. No Rust required |

Direct engine and UI tests and the sweep read files from the last build. Rebuild after source changes. Run `npm run check` and `npm test` before committing.

The [extended sweep](../tools/check-generators.mjs) and [regular generator tests](../tests/generator-fallbacks.test.cjs) share [verification code](../tests/generator-cases.cjs). The sweep checks three difficulties for 24 games, using `CASE0` through `CASE9` and extending hard Stars to `CASE99`. That gives 810 regular samples plus 72 zero-budget runs. Three of the latter are Unruly controls because that generator has no retry loop. Each search stops at two solutions or 100,000 nodes. A passing result has one solution, no truncation and a reference answer that solves the puzzle without errors. Failures identify the game, difficulty and seed and cause a nonzero exit.

## Following a launch

Open `index.html#fifteen?seed=FIF42&difficulty=easy` to trace a direct launch.

1. `index.html` loads `dist/core.js`. [main.ts](../src/main.ts) calls `launch(createCatalog())`. [app-core.ts](../src/app-core.ts) parses the URL and [shell.ts](../src/shell.ts) selects the [catalog entry](../src/catalog.ts).
2. The [asset loader](../src/asset-loader.ts) loads styles in parallel, followed by `puzzle-core.js`, `puzzles-kit.js` and `fifteen.js` in order. Concurrent requests share pending loads. Scripts call `registerBundle` to register a factory. The loader checks the route before invoking the factory and after awaiting it. Navigation aborts the previous route's `AbortSignal`.
3. [Fifteen](../src/fifteen-ui.ts) uses `PuzzleCore.initialBoard` to select a source. An explicit difficulty, seed or `fresh=1` starts a new game. An omitted difficulty may come from the save. An ordinary visit restores a saved position or generates the default board. Synchronous class-based puzzles can use `PuzzleCore.openGame`.
4. Pass the original options object to `puzzleShell.register(controller, opts)`. The first `launch` recognizes it by identity, avoiding duplicate generation. Later explicit launches still start new games. `render()` displays the board. `leave()` clears transient state and flushes unsaved time.
5. Returning to the lobby clears launch parameters while retaining the category and unrelated query parameters. Failed loads can be retried there. Use `index.html#fifteen` without setup parameters to exercise resume.

### Bundle boundaries

- The 30 canvas puzzles share `#puzzleView`, `puzzle-controls.css` and `puzzles.css`. `puzzle-core.js` provides generation helpers, common algorithms and hint navigation. `puzzles-kit.js` adds common reasoning algorithms, canvas translations and the canvas shell. Game-specific `*-hints.ts` adapters ship with their engines and UIs.
- Clues, Knights and Knaves, Logic Grid and Cryptarithm load `puzzle-core.js`, `deduction-shell.js` and their individual bundles. They use `puzzle-controls.css`, `deduction.css` and game-specific CSS. The [deduction shell](../src/deduction-shell.ts) shares startup, setup forms and clocks.
- Update [tsconfig.json](../tsconfig.json), the [bundle manifest](../tools/bundles.mjs) and the [catalog](../src/catalog.ts) together. Ordered classic scripts support `file://`. Because files are transpiled individually, qualify namespace members across files, for example `GridHints.neighbors`.

### Workers and cancellation

[Filling](../src/filling-ui.ts), [Islands](../src/islands-ui.ts) and [Tracks](../src/tracks-ui.ts) call `PuzzleGeneration.run` both on initial construction and when starting another board. The [builder](../tools/build-bundles.mjs) retains module factories through `generatorModules`. The [generation helper](../src/puzzle-generation.ts) creates a Blob worker from those factories, so local files require no additional script fetch. The worker accepts a difficulty and seed and returns a puzzle. The main thread applies saved progress. Keep generator dependencies available inside the worker.

Pass the task's `AbortSignal` through generation. Cancelling a task terminates its worker. The helper checks cancellation again before applying the result. Environments without workers or module factories generate synchronously.

The [cube client](../src/cube-client.ts) manages warmup, solving and cancellation separately. Cancelling a pending synchronous WASM search terminates its worker. Client verification replays up to 512 moves per batch and yields between batches for input and cancellation. An idle worker can be reused.

### Canvas controllers

The [canvas shell](../src/puzzle-shell.ts) reads progress, difficulty, completion and undo availability through `getInfo()`. Pointer, digit and arrow handlers return a `PuzzleInput` value.

| Result | Meaning | Shell action |
| --- | --- | --- |
| `'none'` | No change | Skip drawing and saving |
| `'select'` | Selection or hover changed | Request a frame and reuse validation |
| `'preview'` | Drag in progress | Invalidate validation and request a frame |
| `'move'` | One committed step | Clear hints, save once, refresh controls and check for a win |

Wrap evaluation in `puzzleShell.boardStatus` so progress, resume checks and drawing can share results. Retain original values during a drag. Commit a single undo step on release and roll back on cancellation or lost pointer capture. See [StrokeHistory](../src/puzzle-core.ts) and the [Mosaic controller](../src/mosaic-ui.ts). Let the shell write saves.

Drawing requests coalesce into a single frame. Idle boards stop scheduling frames. Resize and theme changes refresh geometry and colors. Use `pulse` for animated hints and `highlight` for a final redraw when a static highlight expires. A separate clock accumulates time with `performance.now()` and updates the display by the second for resumable games. Pausing, opening a dialog, hiding the page or generating a new board suspends timing. Text puzzles share `Deduction.createClock`.

### Saves and resume

The [storage helpers](../src/app-core.ts) prefix keys with `mountain.`. Before loading a game, the lobby checks the save's top-level `resumable === true`. After loading it calls the instance's `resumable()`. Games validate the full saved position.

- Canvas controllers supply `storageKey`, `snapshot()` and `resumable()`. The shell writes the board, `elapsed` and `resumable` together. Givens are part of the initial position. Pencil marks count as progress. Compare lobby behavior before and after refresh for untouched, notes-only, active, solved, undone and reset positions.
- Large Minesweeper boards keep settings and the resume flag in local storage and snapshots in the `mountain.games` IndexedDB database. Storage restrictions or quota limits can prevent restoration.
- Cube saves separate initial and current positions, total move count and bounded undo history. Check `cubeVariants` and `Twisty.getPuzzle` when changing sizes. Two-layer SQ-1 uses `mountain.sq2.v1` and two-layer SQ-2 uses `mountain.sq2_2.v1`.

## Build outputs

| Path | Purpose |
| --- | --- |
| `src/svg-assets.ts` | Generated by `tools/build-svg.mjs` from `static/svg/icons/` and `static/svg/previews/` |
| `dist/game.js` | Full TypeScript output in `tsconfig.json` order |
| `dist/core.js`, `dist/games/*.js` | Browser entry and lazy bundles from the manifest |
| `dist/test/engines.js`, `dist/test/settings.js` | VM test entries assembled from the same transpiled files |
| `dist/games/cube-worker.js` | Embedded [Rust solver](../wasm/cube/README.md) WASM and fixed model tables |
| `dist/vendor/three.min.js` | Three.js subset, also built by `npm run vendor` |

For missing TNoodle sources, run `git submodule update --init --recursive`. For a missing Rust target, run `rustup target add wasm32-unknown-unknown`. Ordinary builds require no Java. [Refreshing Sudoku fixtures](../README.en.md#sudoku-test-fixtures) needs extra tools.

## Staging and verification

```sh
npm run check
npm test
node tools/stage-pages.mjs pages-dist
```

The [staging script](../tools/stage-pages.mjs) assembles HTML, current browser bundles, vendor scripts, CSS, licenses and `version.json` in a temporary directory before replacing the destination. It excludes `dist/test/` and `dist/game.js`. The script stamps entry URLs with a version that the runtime loader also uses for lazy assets. If the destination contains unrelated files, inspect them and choose a fresh directory. Deploy or archive the entire staged tree with relative paths intact.

[Pages](../.github/workflows/deploy-pages.yml) runs on pushes to `main` or by manual dispatch. [Release](../.github/workflows/release.yml) runs manually. Both workflows type-check and run the full test suite, then stage the resulting build. The default version includes the package version, commit and time. Release sets `APP_VERSION` to the tag and stages into `release-dist`.

Use a separate browser profile for these checks to keep everyday saves intact.

1. Open `pages-dist/index.html` offline. Generate a Filling puzzle and solve a cube. Leave during a slow generation and verify the late result cannot reopen the game.
2. Open `index.html?game=sudoku&cat=numbers&src=test` and return to the lobby from settings. Check the category and `src=test`.
3. Open Fifteen from the lobby and pause with Space. Verify the arrows are inactive. Resume, slide a tile, reload and undo. Check that time spent in a background tab is excluded.
4. Place just one Minesweeper flag, return to the lobby and refresh. Resume should still be available.
