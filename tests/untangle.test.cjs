const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const js = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const env = { console };
vm.runInNewContext(js.split('const prefs =')[0] + '\nthis.Untangle = Untangle; this.PuzzleCore = PuzzleCore;', env);
const { Untangle } = env;

test('Untangle: generates planar graphs that start tangled and untangle to 0 crossings', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const p = Untangle.generate(diff, 'UNT42');
    const solEval = Untangle.evaluate(p.edges, p.solution);
    assert.equal(solEval.totalCrossings, 0, `Solution must be planar for ${diff}`);
    assert.equal(solEval.solved, true);

    const initEval = Untangle.evaluate(p.edges, p.initial);
    assert.ok(initEval.totalCrossings > 0, `Initial state should be tangled for ${diff}`);
    assert.equal(initEval.solved, false);
  }
});

test('Untangle: deterministic with same seed and gives valid hint node', () => {
  const a = Untangle.generate('easy', 'PLAN7');
  const b = Untangle.generate('easy', 'PLAN7');
  assert.deepEqual(a.edges.map(e => [e[0], e[1]]), b.edges.map(e => [e[0], e[1]]));

  const hint = Untangle.getHintNode(a, a.initial);
  assert.ok(hint >= 0 && hint < a.nodeCount);
});
