import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

const ROOT = process.cwd();

const BUNDLES = [
  {
    out: 'dist/core.js',
    files: [
      'src/i18n.ts',
      'src/theme.ts',
      'src/svg-assets.ts',
      'src/catalog.ts',
      'src/shell.ts',
      'src/main.ts',
    ],
  },
  {
    out: 'dist/games/cube-worker.js',
    files: ['src/cube.ts', 'src/cube-solver.ts', 'src/twisty.ts', 'src/twisty-solver.ts', 'src/sq1-tnoodle.ts'],
    worker: true,
  },
  {
    out: 'dist/games/cube.js',
    files: ['src/cube.ts', 'src/cube-i18n.ts', 'src/cube-view.ts', 'src/twisty.ts', 'src/twisty-view.ts', 'src/cube-setup.ts', 'src/cube-ui.ts'],
  },
  {
    out: 'dist/games/sudoku.js',
    files: [
      'src/sudoku.ts',
      'src/sudoku-regions.ts',
      'src/sudoku-generator.ts',
      'src/techniques.ts',
      'src/session.ts',
      'src/records.ts',
      'src/hints.ts',
      'src/records-ui.ts',
      'src/game.ts',
    ],
  },
  {
    out: 'dist/games/mines.js',
    files: [
      'src/mines.ts',
      'src/mines-i18n.ts',
      'src/mines-ui.ts',
    ],
  },
  {
    out: 'dist/games/hexcells.js',
    files: [
      'src/hexcells.ts',
      'src/hexcells-i18n.ts',
      'src/hexcells-ui.ts',
    ],
  },
  {
    out: 'dist/games/nonogram.js',
    files: [
      'src/nonogram.ts',
      'src/nonogram-bank.ts',
      'src/nonogram-i18n.ts',
      'src/nonogram-ui.ts',
    ],
  },
  {
    out: 'dist/games/puzzles-kit.js',
    files: [
      'src/puzzle-core.ts',
      'src/puzzles-i18n.ts',
      'src/puzzle-shell.ts',
    ],
  },
  {
    out: 'dist/games/lightup.js',
    files: [
      'src/lightup.ts',
      'src/lightup-ui.ts',
    ],
  },
  {
    out: 'dist/games/tents.js',
    files: [
      'src/tents.ts',
      'src/tents-ui.ts',
    ],
  },
  {
    out: 'dist/games/loopy.js',
    files: [
      'src/loopy.ts',
      'src/loopy-ui.ts',
    ],
  },
  {
    out: 'dist/games/bridges.js',
    files: [
      'src/bridges.ts',
      'src/bridges-ui.ts',
    ],
  },
  {
    out: 'dist/games/towers.js',
    files: [
      'src/towers.ts',
      'src/towers-ui.ts',
    ],
  },
  {
    out: 'dist/games/unequal.js',
    files: [
      'src/unequal.ts',
      'src/unequal-ui.ts',
    ],
  },
  {
    out: 'dist/games/calcudoku.js',
    files: [
      'src/calcudoku.ts',
      'src/calcudoku-ui.ts',
    ],
  },
  {
    out: 'dist/games/unruly.js',
    files: [
      'src/unruly.ts',
      'src/unruly-ui.ts',
    ],
  },
  {
    out: 'dist/games/mosaic.js',
    files: [
      'src/mosaic.ts',
      'src/mosaic-ui.ts',
    ],
  },
  {
    out: 'dist/games/rectangles.js',
    files: [
      'src/rectangles.ts',
      'src/rectangles-ui.ts',
    ],
  },
  {
    out: 'dist/games/pearl.js',
    files: [
      'src/pearl.ts',
      'src/pearl-ui.ts',
    ],
  },
  {
    out: 'dist/games/islands.js',
    files: [
      'src/islands.ts',
      'src/islands-ui.ts',
    ],
  },
  {
    out: 'dist/games/singles.js',
    files: [
      'src/singles.ts',
      'src/singles-ui.ts',
    ],
  },
  {
    out: 'dist/games/dominosa.js',
    files: [
      'src/dominosa.ts',
      'src/dominosa-ui.ts',
    ],
  },
  {
    out: 'dist/games/flip.js',
    files: [
      'src/flip.ts',
      'src/flip-ui.ts',
    ],
  },
  {
    out: 'dist/games/stars.js',
    files: [
      'src/stars.ts',
      'src/stars-ui.ts',
    ],
  },
  {
    out: 'dist/games/galaxies.js',
    files: [
      'src/galaxies.ts',
      'src/galaxies-ui.ts',
    ],
  },
  {
    out: 'dist/games/signpost.js',
    files: [
      'src/signpost.ts',
      'src/signpost-ui.ts',
    ],
  },
  {
    out: 'dist/games/net.js',
    files: [
      'src/net.ts',
      'src/net-ui.ts',
    ],
  },
  {
    out: 'dist/games/tracks.js',
    files: [
      'src/tracks.ts',
      'src/tracks-ui.ts',
    ],
  },
  {
    out: 'dist/games/magnets.js',
    files: [
      'src/magnets.ts',
      'src/magnets-ui.ts',
    ],
  },
  {
    out: 'dist/games/range.js',
    files: [
      'src/range.ts',
      'src/range-ui.ts',
    ],
  },
  {
    out: 'dist/games/filling.js',
    files: [
      'src/filling.ts',
      'src/filling-ui.ts',
    ],
  },
  {
    out: 'dist/games/undead.js',
    files: [
      'src/undead.ts',
      'src/undead-ui.ts',
    ],
  },
  {
    out: 'dist/games/palisade.js',
    files: [
      'src/palisade.ts',
      'src/palisade-ui.ts',
    ],
  },
  {
    out: 'dist/games/untangle.js',
    files: [
      'src/untangle.ts',
      'src/untangle-ui.ts',
    ],
  },
  {
    out: 'dist/games/crosssums.js',
    files: [
      'src/crosssums.ts',
      'src/crosssums-ui.ts',
    ],
  },
  {
    out: 'dist/games/map.js',
    files: [
      'src/map.ts',
      'src/map-ui.ts',
    ],
  },
  {
    out: 'dist/games/flood.js',
    files: [
      'src/flood.ts',
      'src/flood-ui.ts',
    ],
  },
  {
    out: 'dist/games/fifteen.js',
    files: [
      'src/fifteen.ts',
      'src/fifteen-ui.ts',
    ],
  },
  {
    out: 'dist/games/clues.js',
    files: [
      'src/clues-i18n.ts',
      'src/clues.ts',
      'src/clues-ui.ts',
    ],
  },
  {
    out: 'dist/games/knights.js',
    files: [
      'src/knights-i18n.ts',
      'src/knights.ts',
      'src/knights-ui.ts',
    ],
  },
  {
    out: 'dist/games/zebra.js',
    files: [
      'src/zebra-i18n.ts',
      'src/zebra.ts',
      'src/zebra-ui.ts',
    ],
  },
  {
    out: 'dist/games/cryptarithm.js',
    files: [
      'src/cryptarithm-i18n.ts',
      'src/cryptarithm.ts',
      'src/cryptarithm-ui.ts',
    ],
  },
];

const compilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.None,
  strict: true,
  removeComments: false,
};

for (const bundle of BUNDLES) {
  const parts = [];
  for (const rel of bundle.files) {
    const abs = path.join(ROOT, rel);
    const source = fs.readFileSync(abs, 'utf8');
    const result = ts.transpileModule(source, {
      compilerOptions,
      fileName: rel,
      reportDiagnostics: true,
    });
    if (result.diagnostics && result.diagnostics.length > 0) {
      const msg = result.diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n');
      throw new Error(`Transpile error in ${rel}:\n${msg}`);
    }
    parts.push(`// --- ${rel} ---\n${result.outputText}`);
  }
  const outPath = path.join(ROOT, bundle.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let prefix = '';
  if (bundle.worker) {
    const wasmPath = path.join(ROOT, 'wasm/sq1-tnoodle/target/wasm32-unknown-unknown/release/sq1_tnoodle.wasm');
    if (!fs.existsSync(wasmPath)) {
      throw new Error(`SQ-1 WASM 未找到：${wasmPath}\n请先运行 npm run build:wasm（需要 Rust 工具链与 wasm32-unknown-unknown target）。`);
    }
    // Inline the module so the worker stays a single self-contained script (file:// friendly).
    const base64 = fs.readFileSync(wasmPath).toString('base64');
    prefix = `const SQ1_TNOODLE_WASM_BASE64 = ${JSON.stringify(base64)};\n`;
  }
  const code = `"use strict";\n${prefix}${parts.join('\n')}`;
  // A classic script can supply the worker source even when opened via file://.
  fs.writeFileSync(outPath, bundle.worker ? `function cubeWorkerMain() {\n${code}\nNxSolver.install();\n}\n` : code, 'utf8');
}
