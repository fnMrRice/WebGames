# Logic Games

English | [简体中文](README.md)

**Play online** [fnrice.cn/games](https://fnrice.cn/games)

Browse 53 logic games by category, play offline and keep progress in your browser. The lobby loads the core script first and fetches each game's scripts and styles when you open it.

- **Play offline** — Download a package from [GitHub Releases](../../releases), extract the entire archive and open `index.html`. No server, Java or internet connection is required.
- **Run from source** — Follow the [development steps](#development) to prepare the Git submodule, Node.js and Rust. After building, open `index.html` at the repository root.
- **Contribute or deploy** — See [Adding a new game](#adding-a-new-game), [Releases](#releases) and the [developer guide](docs/development.en.md).

| Game | Direct Link | Description |
| --- | --- | --- |
| Classic Sudoku | `index.html#sudoku` | Standard 9×9 Sudoku with three difficulty rating metrics and step-by-step logic hints |
| Jigsaw Sudoku | `index.html#jigsaw` | Nine connected irregular regions generated from a seed |
| No-Guess Minesweeper | `index.html#mines` | Generates a logically solvable board on the first click; supports Normal and Expert modes |
| Hexcells | `index.html#hexcells` | Hexagonal no-guess logic puzzle with contiguous/non-contiguous line and flower clues |
| B&W Nonogram | `index.html#nonogram` | Classic black-and-white pixel logic puzzle with curated gallery and random generator |
| Color Nonogram | `index.html#nonogram-color` | Multi-color pixel logic puzzle where adjacent runs of different colors need no gap |
| Light Up | `index.html#lightup` | Place bulbs to illuminate all white cells without lighting each other while satisfying wall counts |
| Tents | `index.html#tents` | Pair each tree with a non-adjacent tent matching row and column totals |
| Loopy | `index.html#loopy` | Draw a single closed loop along grid edges matching numbered cell edge counts |
| Bridges | `index.html#bridges` | Connect islands with single or double orthogonal bridges into one non-crossing network |
| Towers | `index.html#towers` | Latin square of building heights matching visibility counts around the border |
| Unequal | `index.html#unequal` | Latin square satisfying all inequality signs between adjacent cells |
| Calcudoku | `index.html#calcudoku` | Latin square where each bold cage satisfies its arithmetic target |
| Unruly | `index.html#unruly` | Fill two colors with equal counts per row/column and no three consecutive identical cells |
| Mosaic | `index.html#mosaic` | Shade cells using 3×3 neighborhood black-cell counts to reveal a mosaic |
| Rectangles | `index.html#rectangles` | Partition the grid into rectangles whose area equals the single number inside each |
| Pearl | `index.html#pearl` | Draw a single closed loop passing through all black and white pearls by turn rules |
| Islands | `index.html#islands` | Form a single connected 2×2-free black sea separating numbered white islands of matching area |
| Singles | `index.html#singles` | Shade duplicate numbers so shaded cells never touch orthogonally and white cells stay connected |
| Dominosa | `index.html#dominosa` | Pair adjacent numbers into a complete non-repeating set of dominoes |
| Flip | `index.html#flip` | Toggle a tile and its orthogonal neighbors to light the whole board, with shortest-solution hints |
| Stars | `index.html#stars` | Place one star per row, column, and region with no two stars touching (including diagonally) |
| Galaxies | `index.html#galaxies` | Divide the grid along edges into 180°-rotationally symmetric galaxies around each dot |
| Signpost | `index.html#signpost` | Follow 8-direction arrows to chain the entire board into a unique `1 → N` path |
| Net | `index.html#net` | Rotate pipe tiles to connect every terminal to the central power source with no loops |
| Tracks | `index.html#tracks` | Lay a single non-branching track from A to B matching row and column track counts |
| Magnets | `index.html#magnets` | Place `+/−` magnets in domino slots so like poles never touch and edge counts match |
| Range | `index.html#range` | Place non-adjacent black walls so each number equals the count of visible white cells in four directions |
| Filling | `index.html#filling` | Fill numbers so each orthogonally connected region of equal digits has size equal to that digit |
| Undead | `index.html#undead` | Place ghosts, vampires, and zombies in a 45° mirror grid matching reflected sightline counts |
| Palisade | `index.html#palisade` | Build walls along grid edges to split the board into equal-area regions matching wall-count clues |
| Untangle | `index.html#untangle` | Drag planar graph vertices freely until no edges cross |
| Cross Sums | `index.html#crosssums` | Classic Kakuro: fill white runs with non-repeating digits 1–9 matching horizontal and vertical sums |
| Map | `index.html#map` | Four-color an irregular planar map so no adjacent regions share a color |
| Flood | `index.html#flood` | Flood-fill from the top-left corner to unify the board into one color within the move limit |
| Fifteen | `index.html#fifteen` | Classic 3×3 / 4×4 / 5×5 sliding puzzle with multi-tile sliding and arrow-key support |
| Clues | `index.html#clues` | Original pure-text deduction game: identify every suspect with zero guessing from statements |
| Knights & Knaves | `index.html#knights` | Classic truth-teller vs. liar logic paradox: deduce each islander's unique identity |
| Logic Grid | `index.html#zebra` | Classic Einstein Zebra puzzle: read text clues and eliminate options in an interactive matrix |
| Cryptarithm | `index.html#cryptarithm` | Classic alphametic arithmetic (including `SEND+MORE=MONEY`): map each letter to a unique digit 0–9 |
| N×N Cube | `index.html#cube` | 2×2 to 17×17 cubes with arrow mode, sticker editor, and offline step-by-step solver |
| Mirror Cube | `index.html#mirror` | Match pieces by thickness to restore the cube's shape |
| Pyraminx | `index.html#pyraminx` | Turn full layers and tips independently on orders 2 to 5 |
| Megaminx | `index.html#megaminx` | Turn any of 12 faces in 72° steps |
| Square-0 | `index.html#sq0` | Rotate four large corners per layer in 90° steps |
| Square-1 (SQ-1) | `index.html#sq1` | Rotate top/bottom layers, align the slice, and flip the right half |
| Square-2 | `index.html#sq2` | Split corners into 30° wedges so every turn permits a slice |
| Super SQ-1 | `index.html#ssq` | Restore the rotating centers as well as the outer rings |
| Gear Cube | `index.html#gear` | Turn a face to drive the middle slice and edge gears |
| Gear Cylinder | `index.html#gearcyl` | Solve a cylindrical variation of the geared puzzle |
| Gear Ball | `index.html#gearball` | Solve the spherical variation with linked gears |
| Mastermorphix | `index.html#mastermorphix` | Restore the tetrahedron's colors and shape on orders 2 to 5 |
| Skewb | `index.html#skewb` | Turn 120° around the four body diagonals |

Language automatically matches browser preferences in order: Simplified Chinese, Traditional Chinese, English, Japanese (falling back to English). Language, appearance mode (Light / Dark / System / Custom), and accent color can be switched in the top bar. Click the speaker icon or press `M` to toggle sound effects across all games. Progress and settings are stored in the browser's local storage; when browsers restrict `file://` storage, cross-session persistence may be unavailable.

## Cubes

Select any cube variant from the **Cubes** category in the lobby. Each variant saves its own progress and supports random scrambles, custom formula starts, undo, reset, and offline auto-solving. Drag stickers to turn layers, drag empty space to orbit the camera, and toggle **Orbit Only** to prevent accidental turns.

- Each save stores the initial and current positions and the total move count. You can undo up to the last 1,000 moves. If loading fails, the saved data stays intact until you explicitly start a new game.
- Use **Quick fill** on N×N, Mirror and SQ puzzles to load a named formula into the command box or Custom Start. In the command box, press Enter or click **Run** to turn the puzzle. Shift + Enter adds a line. Open **Formulas** for more choices and instructions.
- After solving, **Fill stage** loads the remaining moves of the current stage. Run them unchanged to stop at the stage boundary. Running a different sequence exits the guided solution. For solutions without stages, use **Fill moves**. Long sequences can be filled and run in batches.

### Twisty Puzzles

| Puzzle | Quick Start | Move Notation |
| --- | --- | --- |
| Mastermorphix | [Random](index.html#mastermorphix?fresh=1) | `R L U D F B` for outer layers, `M E S` for middle slices, `x y z` for whole-cube rotations. Restore both 4-face colors and shape. |
| Pyraminx | [Formula](index.html#pyraminx?start=U%20R%20L%27%20b) | `U L R B` turn full layers, `u l r b` turn tips only. Each turn is 120°; `'` reverses direction. |
| SQ-1 | [Formula](index.html#sq1?start=%281,0%29%20%2F) | `(1,-2)` turns top clockwise 30° and bottom counterclockwise 60° (each viewed from its face). `/` flips the right half 180°. Unaligned slices cannot flip, and formulas with illegal flips are rejected in full. |
| Skewb | [Random](index.html#skewb?fresh=1) | `R L U B` turn 120° around the four diagonals; `r l d f` turn the opposite halves. |

Twisty puzzles support formula starts. The offline Rust/WASM solver runs in a worker and can solve directly from the current position. Fast mode can also use the move history. Each solution is replayed before display. Mastermorphix also aligns center orientations. SQ-1 offers **Formula solve** (the Vandenbergh method: restore the square, then permute corners and edges) and **Minimum steps** (a short solution computed by the inlined TNoodle WASM two-phase engine, counted in WCA moves — simultaneous top/bottom turns count as one move). SQ-0, SQ-2, and Super SQ also offer **Minimum steps**; models without staged formulas show only that option. No method is guaranteed to be strictly shortest. Solutions support stepping, auto-play, pause, and instant solve.

### N×N Cubes

- Drag a sticker to turn its layer, drag empty space to rotate the view, scroll to zoom, and double-click empty space to reset the camera. When WebGL is unavailable, a 2D net view is shown with button and formula controls.
- Choose orders from 2×2 to 17×17 in the top-right corner (default 3×3). **Arrow Mode** requires restoring both sticker color and orientation (whole-cube rotation still counts as solved). Progress is saved per order and mode.
- Click **Scramble** for a random challenge, or use **Custom Start** to enter formulas, paint stickers, or paste a state string. Cubes of order 5+ let you zoom into a single face for editing. State strings follow `URFDLB` face order, reading $N^2$ stickers row by row per face; Arrow Mode appends `0 1 2 3` (`↑ → ↓ ←`) after each color letter.
- Enter moves such as `R U R' U'` in the command box and press Enter. `2R` turns only the second layer from the right; `3Rw` turns the rightmost three layers together. `M E S` turn the center slice on odd orders or the middle two slices on even orders ≥ 4. Supports whole-cube rotations and parenthesized repetitions (up to 1,000 expanded moves). Undo steps back one move; Reset restores the initial state.
- Direct URL examples: `#cube?size=5&mode=arrows&fresh=1` starts a random 5×5 arrow cube; `#cube?size=4&mode=plain&start=2R%20U%20F2` starts a 4×4 plain cube with a formula. A `state` parameter is also supported.
- Offline auto-solving supports step, play, pause, and instant solve. 2×2 and 3×3 offer **Layer by layer** and **Minimum steps**; 4×4 and above also offer **Reduction**:
  - **Layer by layer**: Solves bottom to top, showing target layer and current algorithm during playback (higher orders may take thousands of moves).
  - **Reduction**: Builds centers, pairs edges, resolves parity, and finishes as a 3×3.
  - **Minimum steps**: Uses known short inverse sequences when applicable, or solves corners and middle edges with TNoodle min2phase before finishing remaining pieces.

## Classic Sudoku

- Click the difficulty or **New Game** to compare one puzzle per difficulty using solution step counts. Select a row to start or click **Refresh Set** to roll new puzzles.
- Classic and Jigsaw Sudoku generate random six-character seeds using uppercase letters and digits for new games and refreshed puzzles. Entering any number or text in the seed box selects the matching puzzle and difficulty. Click the rating badge beside the board to inspect and copy the current seed.
- Both variants generate a solved grid locally and remove clues in random order, checking uniqueness after each removal. The same variant and seed reproduce the board, solution and difficulty. Saves and links from the bank-based version are unsupported.
- **Reset** (with confirmation) returns to the initial board while keeping the seed and ratings, clearing entries, notes, timer, and undo history.
- Select a cell and enter digits; small counters show how many instances of each digit remain.
- Enable Notes mode to toggle candidate digits. Placing a correct digit clears matching candidates in the same row, column, and box; Undo restores them.
- **Auto Notes** recomputes all empty-cell candidates from placed digits and applied eliminations (a single Undo restores previous notes).
- Hints expand step by step. At step 1, click **Another Technique** to choose other techniques applicable to the current board.
- Shortcuts: Arrow keys to move, digits to fill, `N` for notes, `H` for hint, `Z` or `Ctrl+Z` to undo, `Delete`/`Backspace` to erase, `Space` to pause when focused.

### Puzzle Ratings

Both variants count naked singles, hidden singles and trial steps in a fixed solver order. The table below shows how these counts determine difficulty. Ratings stay fixed throughout play.

## Jigsaw Sudoku

A 9×9 board divided into nine orthogonally connected irregular 9-cell regions. Every row, column, and region must contain 1–9 once. Progress, timer, notes, and undo history are saved separately from Classic Sudoku. The generator swaps boundary cells while keeping all regions connected and equal in size. The same seed reproduces both clues and boundaries.

| Difficulty | Classification Criterion |
| --- | --- |
| Easy | Every step has a naked single |
| Medium | Also requires hidden singles in rows, columns, or irregular regions |
| Hard | Requires trial-and-error elimination in the baseline grader |

Tests independently verify region sizes, connectivity, unique solutions and step counts.

## Clear Records

Click the trophy **Records** button beside the board to view local leaderboards for Classic and Jigsaw Sudoku, split by Easy / Medium / Hard and **Clear** vs. **Assisted**.

| Action | Impact on Current Game |
| --- | --- |
| Imported progress | Excluded from the rankings until reset |
| Manual notes, undo, pause | Does not mark as assisted |
| Viewing a hint (even step 1) | Marks as assisted permanently for this run |
| Auto Notes | Counts as assisted by default (toggleable in **Records → Record Settings**) |
| Reset or New Game | Resets timer and assisted status; each puzzle counts once on first completion |

Each board keeps the fastest 10 clears by default (configurable from 1 to 100 in Record Settings), sorted by milliseconds.

## Step-by-Step Hints

In the canvas puzzles, click the lightbulb or press `H` to see the clues and deductions behind the suggested move. This leaves the board unchanged. For example, if a wall needs two bulbs, one is placed and only one site remains, that site must hold the other bulb.

Grid, path and number hints use clues and the current board to explain candidate eliminations, counts and contradictions. When Net has multiple solutions, hints name the rotations that make a move necessary. Games such as Map label valid alternatives. Flood, Fifteen and Untangle show simulated outcomes. Twisty puzzles explain an inverse move or its effect on a verified solution. The [solver audit](docs/solver-audit.md) describes the algorithms, limits and tests in Chinese.

Tracks, Dominosa, Rectangles, Mosaic, Stars, Magnets, Zebra and Cryptarithm reveal longer deductions one step at a time. Click the bulb or press `H` to advance, **Previous** to review and `Esc` to close. Only the last step highlights the target. When available, **Apply** plays the move and **Undo** reverses it. Short hints appear in full. If a cryptarithm contains H, that key selects the letter, so use the bulb for hints.

### Sudoku

Both Classic and Jigsaw Sudoku support progressive hints (`H` to open, **Previous** to step back, `Esc` to close):

- **Placement**: Reveals technique → digit → cell, applying only when you click **Place**. Checks errors first if mistakes exist.
- **Elimination**: Reveals technique → digit → structure cells (green/amber) → eliminated candidates (red strikethrough); click **Eliminate** to apply (`Z` undoes in one step).
- **Another Technique**: Lists all techniques currently applicable to the board, prioritizing singles and falling back to contradiction only when necessary.
- **Notes**: Reasoning uses the board and confirmed eliminations. Erasing or replacing a correct digit clears prior elimination records.

Try seed `demo1` in Classic Sudoku and open **Hint → Another Technique** to preview Naked Pair, Swordfish, and Skyscraper on the opening board.

| Technique | Supported Forms |
| --- | --- |
| [Locked Candidates](https://hodoku.sourceforge.net/en/tech_intersections.php) | Pointing (box → line), Claiming (line → box) |
| [Naked](https://hodoku.sourceforge.net/en/tech_naked.php) & [Hidden Subsets](https://hodoku.sourceforge.net/en/tech_hidden.php) | Pairs, Triples, Quads |
| [Fish](https://hodoku.sourceforge.net/en/tech_fishb.php) | X-Wing, Swordfish, Jellyfish |
| [Single-Digit Patterns](https://hodoku.sourceforge.net/en/tech_sdp.php) | Skyscraper, 2-String Kite |
| [Wings](https://hodoku.sourceforge.net/en/tech_wings.php) | XY-Wing, XYZ-Wing, W-Wing |
| [Simple Coloring](https://hodoku.sourceforge.net/en/tech_col.php) | Color Trap, Color Wrap |
| Uniqueness | Unique Rectangle Type 1 (only when swapping preserves region constraints) |

## No-Guess Minesweeper

Click board size or **New Game** to choose dimensions and difficulty (default: Small, Medium). Switching Normal/Expert keeps size and difficulty. The first click always opens a safe zero-area. Click the magnifier to zoom and scroll/pan.

| Board | Easy (~12%) | Medium (~16%) | Hard (~20%) |
| --- | ---: | ---: | ---: |
| Small 10×10 | 12 mines | 16 mines | 20 mines |
| Medium 16×16 | 31 mines | 41 mines | 51 mines |
| Large 20×20 | 48 mines | 64 mines | 80 mines |
| XL 24×24 | 69 mines | 92 mines | 115 mines |
| Giant 32×32 | 123 mines | 164 mines | 205 mines |

After the first click, you can inspect the board's [3BV](https://minesweeper.wiki.gg/wiki/3bv).

The no-guess and Expert guarantees apply to sides of up to 32 cells. Larger custom boards use fixed random mines in both modes and may require guessing. Use the lightbulb or `H` to inspect visible clues, overlapping regions and mine totals before applying a hint. Flags are never taken as proof.

- **Normal Mode**: Mine positions stay fixed once generated.
- **Expert Mode**: Starting from the second click, if any valid mine layout consistent with all revealed clues puts a mine on the clicked cell, that cell becomes a mine immediately (flags are visual only).
- Left-click to reveal, right-click (or switch to Flag mode) to flag. Clicking a satisfied number chords its remaining neighbors.
- Keyboard: Arrow keys to move, `Enter` to act, `F` to toggle flag.

## Hexcells

100% pure-logic hexagonal no-guess puzzle with deterministic seeds verified by a no-guess solver.

- **Rules & Clues**: Reveal all blue cells and eliminate black cells. Black cell numbers count blue neighbors (6 cells); flower numbers inside blue cells count blue cells within 2 rings (18 cells); border numbers count blue cells along the entire line. `{n}` means contiguous; `-n-` means non-contiguous.
- **Controls**: Left-click to mark blue, right-click to mark black (mode toggle on mobile); click border clues to dim completed lines; supports zoom/pan, single-step logic hints, and auto-clearing satisfied clues.

## Nonogram (B&W / Color)

Reconstruct hidden pixel art from row and column run-length clues.

- **B&W Nonogram (`#nonogram`)**: Adjacent black runs have at least 1 empty cell between them.
- **Color Nonogram (`#nonogram-color`)**: Multi-color palette; same-color runs require a gap, while **different colors may touch directly**.
- The gallery and seeded generator support drag painting, axis lock, automatic crosses, undo and local saves. Review run placements, overlaps and contradictions before applying a hint. When marks conflict or no move is proven, the hint stops and explains why.

## Extended Logic Puzzles

All 34 extended logic puzzles below feature deterministic seeded generation, unique-solution verification (where applicable), auto-save, progress tracking, and smart hints. Canvas puzzles share shortcuts: `Z` undo, `H` hint, `R` reset, `Space` pause (number puzzles also support `1–9`, `Backspace`, arrow keys, and `N` for notes).

- **Light Up** (`7×7 / 10×10 / 12×12`): Place bulbs to light all white cells without mutual illumination while matching numbered walls (`0–4`).
- **Tents** (`6×6 / 8×8 / 10×10`): Pair each tree with an orthogonally adjacent tent; tents never touch (even diagonally) and match row/column counts.
- **Loopy** (`5×5 / 7×7 / 9×9`): Draw a single non-crossing closed loop along grid edges matching numbered cell edge counts (`0–3`).
- **Bridges** (`7×7 / 9×9 / 11×11`): Connect islands orthogonally with `0/1/2` bridges, no crossings, all islands connected into one graph.
- **Towers** (`4×4 / 5×5 / 6×6`): Latin square matching visible tower counts from all four sides.
- **Unequal** (`4×4 / 5×5 / 6×6`): Latin square satisfying all `<`, `>`, `∧`, `∨` inequalities.
- **Calcudoku** (`4×4 / 5×5 / 6×6`): Latin square satisfying `+`, `−`, `×`, `÷` cage targets.
- **Unruly** (`6×6 / 8×8 / 10×10`): Two-color grid with equal row/column counts and no three in a row.
- **Mosaic** (`6×6 / 8×8 / 10×10`): Fill black/white cells matching 3×3 neighborhood counts (`0–9`).
- **Rectangles** (`6×6 / 8×8 / 10×10`): Drag to partition the grid into rectangles matching each contained area number.
- **Pearl** (`5×5 / 6×6 / 6×6 sparse`): Single closed loop obeying white-pearl (straight through, turn before/after) and black-pearl (90° turn with ≥2 straight segments on both arms) rules.
- **Islands** (`5×5 / 6×6 / 7×7`): Single connected 2×2-free black sea separating white islands whose areas equal their numbers.
- **Singles** (`5×5 / 6×6 / 7×7`): Shade duplicate digits so shaded cells never touch orthogonally and white cells stay connected.
- **Dominosa** (`4×5 / 5×6 / 6×7`): Pair adjacent cells into every domino from `0–0` to `N–N` exactly once.
- **Flip** (`4×4 / 5×5 / 6×6`): $\mathbb{F}_2$ Lights Out puzzle with Gaussian-elimination shortest-solution hints.
- **Stars** (`5×5 / 6×6 / 7×7`): Place 1 star per row, column, and colored region with no 8-way adjacency.
- **Galaxies** (`5×5 / 6×6 / 7×7`): Draw edges dividing the board into 180°-symmetric regions around each dot.
- **Signpost** (`4×4 / 5×5 / 5×5 sparse`): Drag along 8-way arrow rays to form a continuous `1 → N` path.
- **Net** (`5×5 / 7×7 / 9×9`): Rotate pipes so all nodes connect to the center power source with no loops.
- **Tracks** (`5×5 / 6×6 / 7×7`): Lay a single track from A to B matching row/column counts.
- **Magnets** (`4×5 / 5×6 / 6×6`): Place `+/−` magnets in domino slots so like poles never touch and edge counts match.
- **Range** (`5×5 / 6×6 / 7×7`): Non-adjacent black walls, connected white cells, numbers equal visible white cells in 4 directions (including self).
- **Filling** (`5×5 / 6×6 / 7×7`): Connected same-digit polyominoes whose area equals their digit.
- **Undead** (`4×4 / 4×4 / 5×5`): Place Ghosts (visible only in mirrors), Vampires (direct only), and Zombies (both) in a 45° mirror grid.
- **Palisade** (`4×4 / 5×4 / 6×5`): Build walls along edges to partition into equal-area regions matching wall-count clues.
- **Untangle** (`8 / 12 / 16` nodes): Drag planar graph nodes until all crossings disappear.
- **Cross Sums** (`5×5 / 6×6 / 7×7`): Classic Kakuro with digits 1–9 and no repeats within a run.
- **Map** (`10 / 16 / 22` regions): Four-color a planar map so adjacent regions differ.
- **Flood** (`8×8 5-color / 10×10 6-color / 12×12 6-color`): Unify the board color from top-left within the move limit.
- **Fifteen** (`3×3 / 4×4 / 5×5`) — Click to slide a row or column, or press an arrow key to move a tile in that direction. Press Space to pause or resume and `Z` to undo. Up to 300 moves remain available for undo after a reload.
- **Clues** (`3×4 / 4×4 / 4×4`): Pure-text deduction with an exact $2^N$ bitmask solver guaranteeing 100% no-guess play; guesses are blocked automatically.
- **Knights & Knaves** (`4 / 5 / 6` islanders): Truth-tellers vs. liars with exact enumeration and live consistency checks.
- **Logic Grid** (`3×3 / 4×3 / 4×4`): Interactive elimination matrix with synchronized house summary cards and strikethrough clues.
- **Cryptarithm** (3-digit, 4-digit, and classics — seed `MONEY` opens `SEND + MORE = MONEY`): Assign unique digits `0–9` with no leading zeros.

## Development

Install Git, Node.js 22.13+, npm and Rust with Cargo. Run these commands from the repository root. Skip the first command if you cloned with `--recurse-submodules`.

```sh
git submodule update --init --recursive
rustup target add wasm32-unknown-unknown
npm ci
npm run build
```

The build generates SVG assets, vendor scripts, independent test entry points and browser bundles. It compiles the [Rust cube solvers](wasm/cube) with TNoodle min2phase and sq12phase to WASM and embeds it in `dist/games/cube-worker.js`. Git ignores the generated `dist/` directory. After building, run `npm run bench:cube -- 20` to [benchmark the worker and verify each solution](wasm/cube/README.md).

Run `npm run check` for TypeScript checks with just the npm dependencies installed. Run `npm test` to rebuild and run the full suite. After a build, use `node --test tests/shell.test.cjs tests/catalog.test.cjs` for the lobby and routing tests.

Run `node tools/check-generators.mjs` after a build for an extended sweep of 24 games across seeds and exhausted retry budgets. It checks reference answers, uniqueness and search cutoffs.

### Releases

After building, run `node tools/stage-pages.mjs pages-dist`. Deploy or zip the contents of `pages-dist/` together. The script refuses to replace a directory that contains unrelated files. Use a fresh directory if you want to keep an older build.

- **GitHub Pages**: Automatically built and deployed on pushes to `main` via `.github/workflows/deploy-pages.yml`.
- **GitHub Release**: Manually bump `version` in `package.json` (and `package-lock.json`), commit and push, then manually trigger the **Build and Publish GitHub Release** workflow in GitHub Actions to package and publish the versioned offline zip archive.

### Adding a New Game

1. For standard canvas puzzles, reuse `src/puzzle-core.ts` and `src/puzzle-shell.ts` (sharing `#puzzleView` and `static/styles/puzzles.css`); for custom layouts, add a `<main id="..." hidden>` element to `index.html`.
2. Implement the `Game` interface from `src/asset-loader.ts` and call `registerBundle('<name>', ...)` at the end of the module. Store the result of `resumable()` in the top-level `resumable` field for the lobby.
3. Register the game in `src/catalog.ts`. Add a matching SVG under `static/svg/previews/` and list the scripts in `tools/bundles.mjs` and `tsconfig.json`. Update both README game tables.
4. Add unit tests under `tests/`, then run `npm run check` and `npm test`.

### Sudoku test fixtures

Fixed test positions cover specific hint techniques and stay out of the game bundle. Only run `npm run bank` or `npm run bank:jigsaw` to refresh these fixtures, then update tests that rely on specific boards.

Rebuilding requires a JDK and Sudoku Explainer's `serate` class ([commit b1f9ed4](https://github.com/1to9only/SudokuExplainer/tree/b1f9ed4dd28dc3a7ad51975d4a8b9dd1d74d6a0e)). On Windows, extract the source to `.cache/SudokuExplainer-main`, place `json-simple` 1.1.1 and `FlatLaf` 3.5.4 at `.cache/json.jar` and `.cache/flatlaf.jar`, then run:

```powershell
Push-Location .cache/SudokuExplainer-main
javac -encoding windows-1252 -cp ".;../json.jar;../flatlaf.jar" diuf/sudoku/test/serate.java
Pop-Location
npm run bank
npm test
```

If `serate` is already compiled, point `SE_CLASSPATH` to it and its dependencies.

## Credits & References

The game logic and UI are primarily written in TypeScript. Cube rendering uses Three.js. The cube solvers use Rust and the two-phase engines from [tnoodle-rs](third_party/tnoodle-rs). The following projects informed the rules, names and ratings.

- **[Simon Tatham's Portable Puzzle Collection](https://www.chiark.greenend.org.uk/~sgtatham/puzzles/)** (MIT License): `Light Up`, `Tents`, `Loopy`, `Bridges`, `Towers`, `Unequal`, `Calcudoku`, `Unruly`, `Mosaic`, `Rectangles`, `Pearl`, `Islands`, `Singles`, `Dominosa`, `Flip`, `Galaxies`, `Signpost`, `Net`, `Tracks`, `Magnets`, `Range`, `Filling`, `Undead`, `Palisade`, `Untangle`, `Map`, `Flood`, `Fifteen`.
- **Public-domain & community classics**: Classic & Jigsaw Sudoku, No-Guess Minesweeper, Hexcells-style hexagonal mines, B&W & Color Nonogram, Star Battle, Cross Sums (Kakuro), Clues, Knights & Knaves, Logic Grid (Zebra Puzzle), and Cryptarithm.
- **Sudoku rating & technique references**: [Sudoku Explainer](https://github.com/1to9only/SudokuExplainer), [HoDoKu](https://github.com/starxmaker/Hodoku) ([hodoku-core-js](https://www.npmjs.com/package/hodoku-core-js)), and [sudoku / ratepuzzle](https://www.npmjs.com/package/sudoku).

## License

The [repository license](LICENSE) is MIT. The [Rust cube solver](wasm/cube/Cargo.toml) and [tnoodle-rs submodule](third_party/tnoodle-rs) specify GPL-3.0-or-later. The generated Three.js script in `dist/vendor/` retains its license text.
