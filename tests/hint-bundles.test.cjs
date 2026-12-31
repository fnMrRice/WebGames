const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = id => fs.readFileSync(require.resolve('../dist/games/' + id + '.js'), 'utf8');
const kit = new vm.Script(read('puzzle-core') + '\n' + read('puzzles-kit'));
const grid = {
  lightup: 'LightUp', tents: 'Tents', mosaic: 'Mosaic', islands: 'Islands', singles: 'Singles',
  stars: 'Stars', rectangles: 'Rectangles', dominosa: 'Dominosa', magnets: 'Magnets', range: 'RangePuzzle', flip: 'Flip',
};
const paths = {
  loopy: 'Loopy', palisade: 'Palisade', pearl: 'Pearl', tracks: 'Tracks',
  signpost: 'Signpost', bridges: 'Bridges', galaxies: 'Galaxies', net: 'Net',
};

test('each puzzle bundle installs only its own hint adapter and can explain a move in isolation', () => {
  const games = { ...grid, ...paths };
  for (const [id, name] of Object.entries(games)) {
    const context = vm.createContext({ registerBundle() {} });
    kit.runInContext(context);
    const { GridHints, PathHints } = context;
    const installed = () => Object.keys(games).filter(key => GridHints[key] || PathHints[key]);
    assert.deepEqual(installed(), []);
    vm.runInContext(read(id), context, { filename: id + '.js' });
    assert.deepEqual(installed(), [id]);
    const explain = id in grid ? GridHints[id] : PathHints[id];
    const engine = context[name];
    if (engine.Game) {
      const game = new engine.Game('easy', 'AUD0');
      assert.ok(explain(game)?.reason, id);
    } else {
      const puzzle = engine.generate('easy', 'AUD0');
      const { width, height } = puzzle;
      const length = id === 'palisade' ? engine.totalEdgeCount(width, height) : width * height;
      assert.ok(explain(puzzle, Array(length).fill(0))?.reason, id);
    }
  }
});
