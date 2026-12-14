const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Flood = Flood; this.PuzzleCore = PuzzleCore;', env);
const { Flood } = env;

test('Flood: generates solvable boards within move limit for all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Flood.generate(diff, 'FLD42');
    assert.equal(Flood.isSolved(p.initial), false);
    const moves = Flood.solveGreedy(p.width, p.height, p.numColors, p.initial);
    assert.ok(moves.length <= p.moveLimit, `Greedy solution (${moves.length}) must fit moveLimit (${p.moveLimit}) for ${diff}`);

    let g = p.initial.slice();
    for (const c of moves) g = Flood.applyFlood(p.width, p.height, g, c);
    assert.equal(Flood.isSolved(g), true);
  }
});

test('Flood: deterministic with same seed', () => {
  const a = Flood.generate('medium', 'WAVE7');
  const b = Flood.generate('medium', 'WAVE7');
  assert.deepEqual(Array.from(a.initial), Array.from(b.initial));
  assert.equal(a.moveLimit, b.moveLimit);
});
