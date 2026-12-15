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

test('cube: every order supports all slice depths, wide turns, rotations and directed saves', () => {
  let seed = 415;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let n = 2; n <= cube.MAX_ORDER; n++) {
    const home = cube.solved(n, true);
    assert.equal(home.length, 6 * n * n);
    const all = cube.parse(n + 'Rw', n).moves;
    assert.deepEqual(cube.applyMoves(home, all), cube.applyMoves(home, moves('x')));
    assert.equal(cube.parse((n+1) + 'Rw', n).ok, false);
    assert.equal(cube.parse('0L', n).ok, false);
    const turns = cube.scrambleFor(n, rand);
    for (let axis = 0; axis < 3; axis++) {
      for (let i = 0; i < n; i++) {
        const layer = i - (n-1)/2;
        const move = cube.layerTurn(axis, layer, 1, n);
        assert.equal(cube.moveAxis(move,n).layers[0], layer);
        assert.equal(cube.quarterTurns(move), 1);
        turns.push(move);
      }
    }
    assert.deepEqual(cube.parse(cube.format(turns),n).moves, turns);
    const state = cube.applyMoves(home, turns);
    assert.equal(cube.validate(state), null);
    assert.equal(cube.validate(state.map(c => c % 6)), null);
    assert.deepEqual(cube.parseColorString(cube.toColorString(state),n,true), state);
    assert.deepEqual(cube.applyMoves(state, cube.invert(turns)),home);
    assert.equal(cube.isSolved(cube.applyMoves(home,moves('x y z'))),true);
  }
});

test('cube: arrows affect victory and reject incompatible pieces and fixed center twists', () => {
  const home = cube.solved(3,true);
  const twisted = cube.applyMoves(home, moves("(U R L U2 R' L')2"));
  assert.equal(cube.isSolved(twisted.map(v => v % 6)), true);
  assert.equal(cube.isSolved(twisted), false);
  assert.equal(cube.angle(twisted[4]), 2);
  assert.equal(cube.validate(twisted), null);
  for (const i of [0,1,4]) {
    const state = home.slice();
    state[i] += 6;
    assert.equal(cube.validate(state), 'direction');
  }
  assert.equal(cube.parseColorString('U4'.repeat(24),2,true),null);
  const even = cube.solved(4,true);
  even[5] += 6;
  assert.equal(cube.validate(even),'duplicate');
});

test('cube: combined offline worker solves from stickers only, including colors already solved', () => {
  const vendor = fs.readFileSync(require.resolve('../dist/vendor/cube-solver.js'), 'utf8');
  const nx = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply;
  const env = { postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this, WorkerGlobalScope = Object;\n' + vendor + nx +
    '\ncubeSolverWorker.call(self); cubeWorkerMain();', env);
  for (const [n, arrows, alg] of [
    [2, false, "U F R B' R2"], [3, true, "(U R F R')7"], [3, true, "(U R L U2 R' L')2"],
    [4, false, "2R"], [4, true, "Rw U2 2B Lw' x 2D F R U B2"],
    [5, true, "M Rw Fw' 2U 3Rw S2 L' 2F x"], [6, false, "3Rw 2U Fw 2B' R S L2"],
    [7, true, "3L 2U M S2 3Bw' Fw R' D U L2 B2"],
  ]) {
    const state = cube.applyMoves(cube.solved(n,arrows),cube.parse(alg,n).moves);
    env.onmessage({data:{id:n,state}});
    assert.equal(reply.id,n);
    assert.ok(reply.ok,reply.error);
    const solution = cube.parse(reply.solution,n,100000);
    assert.ok(solution.ok);
    assert.ok(cube.isSolved(cube.applyMoves(state,solution.moves)),alg);
  }
});

test('cube: small-cube layer formulas and big-cube reduction have valid stage boundaries', () => {
  const vendor = fs.readFileSync(require.resolve('../dist/vendor/cube-solver.js'), 'utf8');
  const nx = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply;
  const env = { postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this, WorkerGlobalScope = Object;\n' + vendor + nx +
    '\ncubeSolverWorker.call(self); cubeWorkerMain();', env);
  const cases = [
    [2, false, "U F R B' R2 U' F"],
    [2, true, "R U2 F' R' U F2 x y"],
    [3, false, "R U R' U' F2 L D' B2 U L' F R' D2"],
    [3, true, "(U R L U2 R' L')2"],
    [3, true, "M S2 x E' L2 U F' B D2 B2 R' F"],
    [4, false, "2R"],
    [4, false, "2R2 U2 2R2 Uw2 2R2 Uw2"],
    [4, false, "Rw U2 2B Lw' 2D F R' U B2 L D'"],
    [4, true, "Rw U2 2B Lw' x 2D F R U B2"],
    [5, false, "M Rw Fw' 2U 3Rw S2 L' 2F"],
    [5, true, "M Rw Fw' 2U 3Rw S2 L' 2F x"],
    [6, false, "3Rw 2U Fw 2B' R S L2 3U' 2R"],
    [6, false, "2R2 3R2 U2 2R2 3R2 3Uw2 2R2 3R2 3Uw2"],
    [7, true, "3L 2U M S2 3Bw' Fw R' D U L2 B2"],
  ];
  cases.forEach(([n, arrows, alg], idx) => {
    const state = cube.applyMoves(cube.solved(n, arrows), cube.parse(alg, n).moves);
    const method = n < 4 ? 'layer' : 'reduction';
    env.onmessage({ data: { id: 100 + idx, state, method } });
    assert.equal(reply.id, 100 + idx);
    assert.ok(reply.ok, `${n}x${n} (${alg}): ${reply.error}`);
    const solution = cube.parse(reply.solution, n, 100000);
    assert.ok(solution.ok, alg);
    assert.ok(cube.isSolved(cube.applyMoves(state, solution.moves)), `unsolved ${n}x${n}: ${alg}`);
    assert.ok(Array.isArray(reply.stages) && reply.stages.length > 0, `missing stages for ${alg}`);
    if (n < 4) {
      assert.ok(reply.stages.every(s => !['centers', 'edges', 'ollParity', 'pllParity'].includes(s.phase)));
      if (!arrows) assert.ok(reply.stages.some(s => s.phase === (n === 2 ? 'f2lCorners' : 'cross')));
    }
    let cursor = 0;
    for (const st of reply.stages) {
      assert.equal(st.start, cursor, `stage start mismatch in ${alg}`);
      assert.ok(st.count > 0, `empty stage in ${alg}`);
      cursor += st.count;
    }
    assert.equal(cursor, solution.moves.length, `stage total mismatch in ${alg}`);
  });
});

test('cube: only big cubes offer reduction and the worker enforces the same choices', () => {
  const worker = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply;
  const env = { postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + worker + '\ncubeWorkerMain();', env);
  for (let n = 2; n <= cube.MAX_ORDER; n++) {
    const methods = n < 4 ? ['layer', 'fast'] : ['layer', 'reduction', 'fast'];
    assert.deepEqual([...cube.solveMethods(n)], methods);
    for (const method of ['layer', 'reduction', 'fast', 'formula']) {
      env.onmessage({ data: { id: n, method, state: cube.solved(n) } });
      assert.equal(reply.ok, methods.includes(method), n + ': ' + method);
    }
  }
});

test('cube: large-cube formulas solve from bottom to top and preserve all completed layers', () => {
  // Deliberately omit cubejs, scramble history and the fast solver's reverse path.
  let reply;
  const env = { postMessage: value => { reply = value; } };
  const worker = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  vm.runInNewContext('var self = this;\n' + worker + '\ncubeWorkerMain();', env);
  let seed = 916;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const phases = new Set();
  function check(state) {
    const n = cube.orderOf(state);
    env.onmessage({ data: { id: n, method: 'layer', state } });
    assert.ok(reply.ok, n + ': ' + reply.error);
    assert.equal(reply.id, n);
    const result = cube.parse(reply.solution, n, 100000);
    assert.ok(result.ok);
    const home = cube.solved(n, cube.directed(state));
    const checkPiece = (i) => assert.equal(state[i], home[i], n + 'x' + n + ' sticker ' + i);
    const faces = cube.facelets(n);
    let position = 0, previousLayer = 0;
    for (const { phase, start, count, formula, layer } of reply.stages) {
      assert.equal(start, position);
      assert.ok(count > 0 && count <= 48);
      assert.ok(['orient', 'directParity', 'directCorners', 'directMidges', 'arrowCenters',
        'directWingParity', 'directWings', 'directCenters'].includes(phase), phase);
      phases.add(phase);
      const part = result.moves.slice(start, start + count);
      assert.equal(cube.format(part), formula);
      if (['directCorners', 'directMidges', 'directWings', 'directCenters'].includes(phase)) {
        assert.ok(Number.isInteger(layer) && layer >= 1 && layer <= n && layer >= previousLayer);
        previousLayer = layer;
        faces.forEach(({ pos }, i) => {
          if (pos[1] + (n + 1) / 2 < layer) checkPiece(i);
        });
      } else {
        assert.equal(previousLayer, 0, 'preparation after the first layer');
      }
      state = cube.applyMoves(state, part);
      position += count;
    }
    assert.equal(position, result.moves.length);
    assert.ok(cube.isSolved(state), 'order ' + n);
  }

  check(cube.solved(4));
  for (const n of [4, 5, 6, 7, 17]) {
    for (const arrows of [false, true]) {
      const moves = cube.scrambleFor(n, rand).concat(cube.parse('x M S y z E', n).moves);
      check(cube.applyMoves(cube.solved(n, arrows), moves));
    }
  }
  check(cube.applyMoves(cube.solved(5, true), moves("(U R L U2 R' L')2")));
  check(cube.applyMoves(cube.solved(4), cube.parse('2R2 U2 2R2 Uw2 2R2 Uw2', 4).moves));
  for (const phase of ['directParity', 'directCorners', 'directMidges', 'arrowCenters',
    'directWingParity', 'directWings', 'directCenters']) assert.ok(phases.has(phase), phase);
});
