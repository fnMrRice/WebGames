const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

const code = fs.readFileSync(require.resolve('../dist/games/sudoku.js'), 'utf8');
function openSudoku(autoAssist) {
  const saves = new Map([['sudoku.records.v1', { autoAssist }]]);
  const element = { addEventListener() {}, append() {} };
  const generated = [];
  const games = vm.runInNewContext(code + `
    const generate = seededEntry;
    seededEntry = (seed, variant) => { generated.push([seed, variant]); return generate(seed, variant); };
    sudokuGames()`, {
    generated, hasSavedProgress: () => false, svgPreviewById: id => id,
    TextEncoder, performance, registerBundle() {},
    window: { addEventListener() {}, setInterval() {} },
    document: { addEventListener() {}, createElement: () => ({}) },
    isObject: x => x != null && typeof x === 'object',
    dialog: element, get: () => element, button: () => ({}),
    read: key => saves.get(key),
    save: (key, value) => saves.set(key, JSON.parse(JSON.stringify(value))),
  });
  return { games, saves, generated };
}

test('notes links follow the same assistance and undo rules as the Auto Notes button', () => {
  for (const enabled of [true, false]) {
    const { games, saves } = openSudoku(enabled);
    for (const game of games) {
      game.launch({ seed: 'demo1', notes: true });
      const saved = saves.get(game.id + '.v2');
      assert.equal(saved.assisted, enabled);
      assert.equal(saved.resumable, true);
      assert.equal(saved.history.length, 1);
      assert.ok(saved.step.notes.some(Boolean));
    }
  }
});

test('a Sudoku link only generates the requested variant and puzzle', () => {
  const { games, generated } = openSudoku(true);
  games[1].launch({ seed: 'demo1' });
  assert.equal(games[0].resumable(), false);
  assert.equal(games[0].preview(), 'sudoku');
  assert.equal(generated.length, 1);
  assert.deepEqual(Array.from(generated[0]), ['demo1', 'jigsaw']);
});
