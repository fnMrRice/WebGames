const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.MapPuzzle = MapPuzzle; this.PuzzleCore = PuzzleCore;', env);
const { MapPuzzle } = env;

test('MapPuzzle: generates valid 4-colorable planar maps for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = MapPuzzle.generate(diff, 'MAP42');
    const v = MapPuzzle.validate(p, p.solution);
    assert.equal(v.solved, true, `Solution must be a valid 4-coloring for ${diff}`);
    assert.equal(v.errorCount, 0);
  }
});

test('MapPuzzle: deterministic and provides valid hints', () => {
  const a = MapPuzzle.generate('easy', 'GEO9');
  const b = MapPuzzle.generate('easy', 'GEO9');
  assert.deepEqual(Array.from(a.cellRegion), Array.from(b.cellRegion));

  const h = MapPuzzle.getHint(a, a.givens);
  assert.ok(h);
  assert.ok(h.color >= 1 && h.color <= 4);
});
