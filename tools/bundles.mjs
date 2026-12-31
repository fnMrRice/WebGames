// Bundle order matters: the browser loads classic scripts, including over file://.
const puzzles = [
  'lightup', 'tents', 'loopy', 'bridges', 'towers', 'unequal', 'calcudoku', 'unruly',
  'mosaic', 'rectangles', 'pearl', 'islands', 'singles', 'dominosa', 'flip', 'stars',
  'galaxies', 'signpost', 'net', 'tracks', 'magnets', 'range', 'filling', 'undead',
  'palisade', 'untangle', 'crosssums', 'map', 'flood', 'fifteen',
];

const textPuzzles = ['clues', 'knights', 'zebra', 'cryptarithm'];

const puzzleHints = new Set([
  'lightup', 'tents', 'mosaic', 'islands', 'singles', 'stars', 'rectangles', 'dominosa', 'magnets', 'range', 'flip',
  'loopy', 'palisade', 'pearl', 'tracks', 'signpost', 'bridges', 'galaxies', 'net',
]);

function puzzleBundle(id, localized = false) {
  const files = [`src/${id}.ts`];
  if (puzzleHints.has(id)) files.push(`src/${id}-hints.ts`);
  files.push(`src/${id}-ui.ts`);
  if (localized) files.unshift(`src/${id}-i18n.ts`);
  return { out: `dist/games/${id}.js`, files };
}

export const BUNDLES = [
  {
    out: 'dist/core.js',
    files: [
      'src/i18n.ts',
      'src/theme.ts',
      'src/svg-assets.ts',
      'src/catalog.ts',
      'src/app-core.ts',
      'src/settings.ts',
      'src/asset-loader.ts',
      'src/theme-ui.ts',
      'src/shell.ts',
      'src/main.ts',
    ],
  },
  {
    out: 'dist/games/cube-worker.js',
    files: ['src/cube-solver.ts'],
    models: ['src/cube.ts', 'src/twisty.ts', 'src/cube-poly-data.ts'],
    worker: true,
  },
  {
    out: 'dist/games/cube.js',
    files: ['src/cube.ts', 'src/cube-i18n.ts', 'src/cube-view.ts', 'src/twisty.ts', 'src/twisty-view.ts',
      'src/cube-setup.ts', 'src/cube-client.ts', 'src/cube-ui.ts'],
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
    out: 'dist/games/puzzle-core.js',
    files: ['src/puzzle-generation.ts', 'src/puzzle-core.ts', 'src/hint-navigation.ts'],
  },
  {
    out: 'dist/games/deduction-shell.js',
    files: ['src/deduction-shell.ts'],
  },
  {
    out: 'dist/games/puzzles-kit.js',
    files: [
      'src/number-hints.ts',
      'src/count-hints.ts',
      'src/grid-hints.ts',
      'src/path-hints.ts',
      'src/puzzles-i18n.ts',
      'src/puzzle-shell.ts',
    ],
  },
  ...puzzles.map(id => puzzleBundle(id)),
  ...textPuzzles.map(id => puzzleBundle(id, true)),
];
