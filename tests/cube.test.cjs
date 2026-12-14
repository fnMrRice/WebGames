const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../dist/games/cube.js'), 'utf8');
const { Rubik: cube, cubeText } = vm.runInNewContext(source + '\n({Rubik, cubeText})', { registerBundle() {} });
const solved = cube.solved();
function moves(notation) {
  const parsed = cube.parse(notation);
  assert.ok(parsed.ok, notation);
  return parsed.moves;
}
const position = alg => cube.applyMoves(solved, moves(alg));

test('cube: every move permutes the 54 stickers, preserves legality and has a valid inverse', () => {
  const indexes = solved.map((_, i) => i);
  for (const base of cube.BASES) {
    const one = moves(base)[0];
    const changed = cube.applyMove(indexes, one);
    assert.equal(new Set(changed).size, 54);
    assert.deepEqual(cube.applyMoves(changed, cube.invert([one])), indexes);
    assert.deepEqual(cube.applyMoves(indexes, Array(4).fill(one)), indexes);
    assert.equal(cube.validate(position(base)), null, base);
    const { axis, layers } = cube.moveAxis(one);
    if (layers.length === 1) {
      for (const sign of [-1, 1]) {
        const swipe = cube.layerTurn(axis, layers[0], sign);
        assert.equal(swipe.base, base);
        assert.equal(cube.quarterTurns(swipe), sign);
      }
    }
  }
});

test('cube: notation, orientation and malformed or excessive input', () => {
  assert.equal(cube.format(moves("r R3 (F U’)2 [L B2]'")), "Rw R' F U' F U' B2 L'");
  assert.deepEqual(position("(R U R' U')6"), solved);
  assert.deepEqual(position("x y z"), position("R M' L' U E' D' F S B'"));
  assert.deepEqual(position("r u f"), position("R M' U E' F S"));
  assert.ok(cube.isSolved(position('x y')));
  assert.equal(cube.toFaceletString(position('x y')), cube.toColorString(solved));
  for (const alg of ["(R", "U]", "(B]", 'R Q', '((F)99)99', '('.repeat(5000)]) {
    assert.equal(cube.parse(alg).ok, false);
  }
  const scramble = cube.randomScramble();
  assert.equal(scramble.length, 25);
  const state = cube.applyMoves(solved, scramble);
  assert.deepEqual(cube.parseColorString(cube.toColorString(state)), state);
  assert.deepEqual(cube.applyMoves(state, cube.invert(scramble)), solved);
  for (const loc of Object.values(cubeText)) assert.deepEqual(Object.keys(loc), Object.keys(cubeText.en));
});

test('cube: reject impossible painted layouts before invoking solver', () => {
  function swap(...cycles) {
    const s = solved.slice();
    for (const cycle of cycles) cycle.forEach((i, j) => { s[i] = solved[cycle[(j + 1) % cycle.length]]; });
    return cube.validate(s);
  }
  assert.equal(cube.parseColorString('U'.repeat(53)), null);
  assert.equal(cube.validate(cube.parseColorString('.'.repeat(54))), 'unpainted');
  assert.equal(cube.validate(Array(54).fill(0)), 'count');
  assert.equal(swap([4, 13]), 'centers');
  assert.equal(swap([10, 32]), 'piece');
  assert.equal(swap([5, 32]), 'parity');
  assert.equal(swap([8, 9, 20]), 'twist');
  assert.equal(swap([5, 10]), 'flip');
  assert.equal(swap([10, 19]), 'parity');
});

test('cube: offline cubejs worker solves scrambled and reoriented positions', () => {
  const script = fs.readFileSync(require.resolve('../dist/vendor/cube-solver.js'), 'utf8');
  const worker = vm.runInNewContext(script + '\ncubeSolverWorker.toString()');
  let reply;
  const env = { postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this, WorkerGlobalScope = Object; (' + worker + ').call(self)', env);
  for (const alg of ["R U R' U' F2", "M S2 x E' Rw z y L2 U F' B D2 B2 R' F L2 U2 D' B"]) {
    const state = position(alg);
    env.onmessage({ data: { cmd: 'solve', id: 37, facelets: cube.toFaceletString(state) } });
    assert.equal(reply.id, 37);
    assert.ok(reply.ok, reply.error);
    assert.ok(cube.isSolved(cube.applyMoves(state, moves(reply.solution))));
  }
});
