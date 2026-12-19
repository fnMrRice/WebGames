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
  assert.equal([cubeText['zh-CN'].methodLayer, cubeText['zh-CN'].methodSqFormula,
    cubeText['zh-CN'].methodReduction, cubeText['zh-CN'].methodFast].join('|'), '层先法|公式解法|降阶法|最少步骤');
  assert.equal(cubeText['zh-TW'].methodFast, '最少步數');
  assert.equal(cubeText.en.methodSqFormula, 'Formula solve');
  assert.equal(cubeText.en.methodFast, 'Minimum steps');
  assert.equal(cubeText.ja.methodFast, '最短手順');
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

test('cube: offline Rust/WASM worker solves scrambled and reoriented positions', () => {
  const worker = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + worker + '\ncubeWorkerMain();', env);
  for (const alg of ["R U R' U' F2", "M S2 x E' Rw z y L2 U F' B D2 B2 R' F L2 U2 D' B"]) {
    const state = position(alg);
    env.onmessage({ data: { id: 37, state } });
    assert.equal(reply.id, 37);
    assert.ok(reply.ok, reply.error);
    assert.ok(cube.isSolved(cube.applyMoves(state, moves(reply.solution))));
  }
});

test('cube: bulk replay agrees with individual moves on narrow slices, center spins and whole rotations', () => {
  for (const n of [2, 3, 6, 17]) for (const marked of [false, true]) {
    const state = cube.solved(n, marked);
    const slices = n > 2 ? "M E2 S' " : '';
    const parsed = cube.parse("R U' F2 Rw x y2 z " + slices + n + "L " + n + "Fw", n);
    assert.ok(parsed.ok);
    assert.deepEqual(cube.applyMoves(state, parsed.moves), parsed.moves.reduce(cube.applyMove, state));
    assert.deepEqual(state, cube.solved(n, marked));
  }
});

test('cube: a single WASM worker switches between inverse shortcuts and position-only searches', () => {
  const { Twisty } = vm.runInNewContext(source + '\n({Twisty})', { registerBundle() {} });
  const worker = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply, seed = 260619;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32);
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + worker + '\ncubeWorkerMain();', env);
  for (const id of ['pyra4', 'pyra5', 'morph4', 'morph5', 'megaminx', 'sq0_4', 'sq2_3', 'ssq_2', 'pyra4']) {
    const p = Twisty.getPuzzle(id);
    const scramble = p.scramble(rand);
    const state = Twisty.tryMoves(p, p.solved(), scramble);
    for (const history of [p.format(scramble), '']) {
      env.onmessage({ data: { id, puzzle: id, state, history } });
      assert.ok(reply.ok, id + ' ' + reply.error);
      assert.equal(reply.reversed, !!history, id);
      const parsed = p.parse(reply.solution, 100000);
      assert.ok(parsed.ok, id + ' ' + reply.solution);
      const end = Twisty.tryMoves(p, state, parsed.moves);
      assert.ok(end && p.isSolved(end), id + ' ' + reply.solution);
    }
  }
  const invalid = cube.solved();
  invalid[3] += 2 ** 32;
  for (const state of [invalid, [], [0, 1, 2], Array(54).fill(0)]) {
    env.onmessage({ data: { id: 1, state } });
    assert.equal(reply.ok, false);
  }
  const state = cube.applyMoves(cube.solved(4), moves("R F2 D"));
  env.onmessage({ data: { id: 2, state, history: 'R F F D' } });
  assert.equal(reply.solution, "D' F2 R'");
  assert.equal(reply.reversed, true);
  env.onmessage({ data: { id: 3, state, history: 'R F F D', method: 'layer' } });
  assert.ok(reply.ok, reply.error);
  assert.equal(reply.reversed, false);
  assert.ok(reply.stages.length);
});

test('cube: prewarming is silent and a long two-layer scramble uses the corner solver', () => {
  const worker = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  const replies = [];
  const env = { atob, TextDecoder, postMessage: value => replies.push(value) };
  vm.runInNewContext('var self = this;\n' + worker + '\ncubeWorkerMain();', env);
  env.onmessage({ data: { warmup: 'engine' } });
  const history = "R U F' R2 U' F2 R D' R' U B F R L D F";
  for (const n of [2, 6, 2, 3, 4, 2]) {
    if (n === 3) env.onmessage({ data: { warmup: '333' } });
    for (const marked of [false, true]) {
      assert.equal(replies.length, 0);
      const state = cube.applyMoves(cube.solved(n, marked), moves(history));
      env.onmessage({ data: { id: n, state, history: n === 2 ? history : '', method: 'fast' } });
      const reply = replies.shift();
      assert.ok(reply.ok, reply.error);
      assert.equal(reply.reversed, false);
      const result = cube.parse(reply.solution, n, 100000);
      assert.ok(result.ok);
      if (n === 2) assert.ok(result.moves.length <= 13);
      assert.ok(cube.isSolved(cube.applyMoves(state, result.moves)));
    }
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
  const nx = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + nx + '\ncubeWorkerMain();', env);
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
  const nx = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + nx + '\ncubeWorkerMain();', env);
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
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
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
  // Solve from the position alone, without scramble history.
  let reply;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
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

test('twisty: SQ-2/4, SQ formula solver, Mirror, Megaminx, and Gear Cube models & solvers', () => {
  const { Twisty } = vm.runInNewContext(source + '\n({Twisty})', { registerBundle() {} });
  const nx = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + nx + '\ncubeWorkerMain();', env);

  // Piece counts & group sanity
  assert.equal(Twisty.SQ2.pieces.length, 16);
  assert.equal(Twisty.SQ4.pieces.length, 32);
  assert.equal(Twisty.MIRROR.pieces.length, 26);
  assert.equal(Twisty.MEGAMINX.pieces.length, 62);
  assert.equal(Twisty.GEAR.pieces.length, 26);
  assert.equal(Twisty.GEAR_EDGE_INDICES.length, 12);
  for (const id of Twisty.GEAR_EDGE_INDICES) {
    assert.equal(Twisty.GEAR.pieces[id].stickers.length, 2, `gear edge ${id} missing stickers`);
  }
  assert.equal(Twisty.ICOSA_GROUP.quats.length, 60);

  // Megaminx scramble & invert
  const megaScr = Twisty.MEGAMINX.scramble();
  const megaState = Twisty.MEGAMINX.applyMoves(Twisty.MEGAMINX.solved(), megaScr);
  assert.equal(Twisty.MEGAMINX.isSolved(megaState), false);
  assert.equal(Twisty.MEGAMINX.isSolved(Twisty.MEGAMINX.applyMoves(megaState, Twisty.MEGAMINX.invert(megaScr))), true);

  // Gear Cube: R repeated 12 times returns to identity, R R' = identity
  const gearR = Twisty.GEAR.parse('R').moves[0];
  let g = Twisty.GEAR.solved();
  for (let i = 0; i < 12; i++) g = Twisty.GEAR.applyMove(g, gearR);
  assert.equal(Twisty.GEAR.isSolved(g), true);

  // Worker offline solves (including staged formula solves for SQ-1, SQ-2, SQ-4, Mirror, and optimal Gear)
  const cases = [
    ['sq1', 'layer', '(1,0) / (3,0) / (-1,-1) / (-2,1) / (0,3)'],
    ['sq2', 'layer', '(1,0) / (-1,-1) / (3,0) / (0,1)'],
    ['sq4', 'layer', '(1,0) [1,0] / (-1,-1) [3,0] / (0,1) [-1,0]'],
    ['mirror', 'layer', "R U R' U' F2 L D' B2 U L' F"],
    ['mirror', 'fast', "R U2 F' L D B2 R' U"],
    ['gear', 'fast', "R U F R' U' F"],
    ['gearcyl', 'fast', "U F R U' F'"],
    ['gearball', 'fast', "F R U F' R'"],
  ];
  cases.forEach(([id, method, alg], idx) => {
    const p = Twisty.PUZZLES[id];
    const parsed = p.parse(alg);
    assert.ok(parsed.ok, id + ': ' + alg);
    const state = Twisty.tryMoves(p, p.solved(), parsed.moves);
    assert.ok(state, id + ' blocked: ' + alg);
    env.onmessage({ data: { id: 500 + idx, puzzle: id, method, state } });
    assert.ok(reply.ok, `${id} (${method}): ${reply.error}`);
    const sol = p.parse(reply.solution, 100000);
    assert.ok(sol.ok, `${id} bad solution: ${reply.solution}`);
    const end = Twisty.tryMoves(p, state, sol.moves);
    assert.ok(end && p.isSolved(end), `${id} unsolved after ${reply.solution}`);
    if (method === 'layer') {
      assert.ok(Array.isArray(reply.stages) && reply.stages.length > 0, `${id} missing stages`);
      let cursor = 0;
      for (const st of reply.stages) {
        assert.equal(st.start, cursor);
        assert.ok(st.count > 0);
        cursor += st.count;
      }
      assert.equal(cursor, sol.moves.length);
    }
  });
});

test('twisty: SQ1/SQ2 2-6 layers, Morphix & Pyraminx 2-5 orders, and Pyraminx 2D painter', () => {
  const { Twisty } = vm.runInNewContext(source + '\n({Twisty})', { registerBundle() {} });
  const nx = fs.readFileSync(require.resolve('../dist/games/cube-worker.js'), 'utf8');
  let reply;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + nx + '\ncubeWorkerMain();', env);

  // SQ-1 & SQ-2 across 2..6 layers: scramble + invert returns to solved; SQ-2 never blocks '/'
  for (const layers of [2, 3, 4, 5, 6]) {
    const sq1Id = layers === 3 ? 'sq1' : `sq1_${layers}`;
    const sq2Id = `sq2_${layers}`;
    const p1 = Twisty.getPuzzle(sq1Id);
    const p2 = Twisty.getPuzzle(sq2Id);
    assert.ok(p1 && p2, `missing SQ puzzle for ${layers} layers`);
    const scr1 = p1.scramble();
    const st1 = Twisty.tryMoves(p1, p1.solved(), scr1);
    assert.ok(st1 && !p1.isSolved(st1), `${sq1Id} scramble`);
    const back1 = Twisty.tryMoves(p1, st1, p1.invert(scr1));
    assert.ok(back1 && p1.isSolved(back1), `${sq1Id} invert`);

    const scr2 = p2.scramble();
    const st2 = Twisty.tryMoves(p2, p2.solved(), scr2);
    assert.ok(st2 && !p2.isSolved(st2), `${sq2Id} scramble`);
    const back2 = Twisty.tryMoves(p2, st2, p2.invert(scr2));
    assert.ok(back2 && p2.isSolved(back2), `${sq2Id} invert`);

    // SQ-2 must allow '/' after any (u, d) rotation (unbandaged 30° wedges)
    const testAlg = p2.parse('(1,2) / (-5,1) / (3,-4) /');
    assert.ok(testAlg.ok, `${sq2Id} parse`);
    assert.ok(Twisty.tryMoves(p2, p2.solved(), testAlg.moves), `${sq2Id} unbandaged slash`);
  }

  // Morphix & Pyraminx across 2..5 orders: scramble + invert returns to solved
  for (const id of ['pyra2', 'pyraminx', 'pyra4', 'pyra5', 'morph2', 'mastermorphix', 'morph4', 'morph5']) {
    const p = Twisty.getPuzzle(id);
    assert.ok(p, `missing ${id}`);
    const scr = p.scramble();
    const st = Twisty.tryMoves(p, p.solved(), scr);
    assert.ok(st && !p.isSolved(st), `${id} scramble`);
    const back = Twisty.tryMoves(p, st, p.invert(scr));
    assert.ok(back && p.isSolved(back), `${id} invert`);
  }

  // Worker offline solves for pyra2, morph2, sq1_5, sq1_6
  const extraCases = [
    ['pyra2', 'fast', "R U' L B' R"],
    ['morph2', 'fast', "R U R' F' U2"],
    ['sq1_5', 'layer', '(1,0) [1,0] / (-1,-1) [3,0] / (0,1) [-1,0]'],
    ['sq1_6', 'layer', '(1,0) [1,0] {1,0} / (-1,-1) [3,0] {0,-1} / (0,1) [-1,0] {2,0}'],
  ];
  extraCases.forEach(([id, method, alg], idx) => {
    const p = Twisty.getPuzzle(id);
    const parsed = p.parse(alg);
    assert.ok(parsed.ok, `${id} parse: ${alg}`);
    const state = Twisty.tryMoves(p, p.solved(), parsed.moves);
    assert.ok(state, `${id} blocked: ${alg}`);
    env.onmessage({ data: { id: 600 + idx, puzzle: id, method, state } });
    assert.ok(reply.ok, `${id} (${method}): ${reply.error}`);
    const sol = p.parse(reply.solution, 100000);
    assert.ok(sol.ok, `${id} bad solution: ${reply.solution}`);
    const end = Twisty.tryMoves(p, state, sol.moves);
    assert.ok(end && p.isSolved(end), `${id} unsolved after ${reply.solution}`);
  });

  // Pyraminx 2D net paint round-trip & validation (2-order and 3-order)
  for (const order of [2, 3]) {
    const id = order === 2 ? 'pyra2' : 'pyraminx';
    const p = Twisty.getPuzzle(id);
    const scr = p.scramble();
    const state = p.applyMoves(p.solved(), scr);
    const colors = Twisty.pyraNetColors(order, state);
    assert.equal(colors.length, 4 * order * order);
    const parsed = Twisty.pyraFromNetColors(order, colors);
    assert.ok(parsed.state, `pyra${order} round-trip failed: ${parsed.error}`);
    // Solve reconstructed state via worker to verify full geometric & group consistency
    env.onmessage({ data: { id: 700 + order, puzzle: id, method: 'fast', state: parsed.state } });
    assert.ok(reply.ok, `pyra${order} painted solve failed: ${reply.error}`);
    const sol = p.parse(reply.solution, 1000);
    const end = Twisty.tryMoves(p, parsed.state, sol.moves);
    assert.ok(end && p.isSolved(end), `pyra${order} painted state did not solve`);
  }

  // Pyraminx 3-order validation error checks
  const solved3 = Twisty.pyraNetColors(3, Twisty.getPuzzle('pyraminx').solved());
  // 1. Unpainted cell
  const unpainted = solved3.slice();
  unpainted[0] = -1;
  assert.equal(Twisty.pyraFromNetColors(3, unpainted).error, 'unpainted');
  // 2. Wrong color count
  const badCount = solved3.slice();
  badCount[0] = (badCount[0] + 1) % 4;
  assert.equal(Twisty.pyraFromNetColors(3, badCount).error, 'count');
  // 3. Single flipped edge (swap the two facelets of one edge)
  const flipped = solved3.slice();
  // On row 1 of F (indices 1,2,3) and R (indices 10,11,12), swap F's right edge (idx 3) with R's left edge (idx 10)
  [flipped[3], flipped[10]] = [flipped[10], flipped[3]];
  const flipRes = Twisty.pyraFromNetColors(3, flipped);
  assert.equal(flipRes.error, 'flip', 'single flipped edge must fail with flip');

  // SQ-0 (2..6 layers) & Super SQ-1 (2..6 layers with spinning semicircle center disc)
  for (const layers of [2, 3, 4, 5, 6]) {
    for (const id of [`sq0_${layers}`, `ssq_${layers}`]) {
      const p = Twisty.getPuzzle(id);
      assert.ok(p, `missing ${id}`);
      assert.ok(p.pieces.every(pc => pc && pc.body.length > 0), `${id} has null/empty piece mesh`);
      const scr = p.scramble();
      const st = Twisty.tryMoves(p, p.solved(), scr);
      assert.ok(st && !p.isSolved(st), `${id} scramble`);
      const back = Twisty.tryMoves(p, st, p.invert(scr));
      assert.ok(back && p.isSolved(back), `${id} invert`);
    }
  }
  for (const id of ['sq0_2', 'sq1_2', 'sq2_2', 'ssq_2']) {
    const p = Twisty.getPuzzle(id);
    const slabs = id === 'ssq_2' ? p.pieces.slice(0, -4) : p.pieces;
    const verts = slabs.flatMap(pc => pc.body.flatMap(face => face.verts));
    const extent = axis => Math.max(...verts.map(v => Math.abs(v[axis])));
    assert.ok(Math.abs(2 * extent(1) - extent(0)) < 1e-6, id);
    assert.ok(slabs.every(pc => pc.stickers.some(st => st.normal[1] > 0.99)), id);
  }

  for (const id of ['ssq_2', 'ssq_3', 'ssq_4', 'ssq_5', 'ssq_6']) {
    const p = Twisty.getPuzzle(id);
    const home = p.solved();
    const turn = p.parse('<1,1>').moves[0];
    assert.equal(p.parse('<1,0>').ok, false);
    assert.equal(p.parse('<0,1>').ok, false);
    assert.deepEqual(Array.from(p.applyMove(home, turn).slice(-4)), [1, 0, 3, 2]);
    assert.equal(p.simplify([turn, turn]).length, 0);
    const anim = p.animFor(home, turn);
    assert.equal(anim.movingMeshIds.length, 4);
    for (const mesh of anim.movingMeshIds) {
      assert.ok(p.swipeCandidates(home, mesh).some(c => c.move.token === '<1,1>'));
    }
    // Three repetitions restore every ring with an odd number of slashes.
    const halfTurns = ['(6,0)', '[6,0]', '{6,0}'].slice(0, Math.floor(Number(id.slice(4)) / 2));
    const centerOnly = ('/ ' + halfTurns.join(' ') + ' ').repeat(3);
    for (const sequence of ['/', '/ <1,1>', '/ <1,1> /', centerOnly]) {
      const state = p.applyMoves(home, p.parse(sequence).moves);
      assert.ok(!p.isSolved(state));
      env.onmessage({ data: { id: 801, puzzle: id, method: 'layer', state } });
      assert.ok(reply.ok, id + ' ' + sequence + ' ' + reply.error);
      const solution = p.parse(reply.solution, 10000);
      assert.ok(solution.ok && p.isSolved(Twisty.tryMoves(p, state, solution.moves)), id);
    }
  }

  // SQ-0 & Super SQ-1 offline solves (both layer formula and fast modes)
  for (const id of ['sq0_2', 'sq0_3', 'ssq_2', 'ssq_3', 'ssq_4', 'ssq_5', 'ssq_6']) {
    const p = Twisty.getPuzzle(id);
    const st = p.applyMoves(p.solved(), p.scramble());
    for (const method of ['layer', 'fast']) {
      env.onmessage({ data: { id: 800, puzzle: id, method, state: st } });
      assert.ok(reply.ok, `${id} (${method}) solve failed: ${reply.error}`);
      const sol = p.parse(reply.solution, 10000);
      assert.ok(sol.ok, `${id} bad solution: ${reply.solution}`);
      const end = Twisty.tryMoves(p, st, sol.moves);
      assert.ok(end && p.isSolved(end), `${id} (${method}) unsolved after ${reply.solution}`);
      if (method === 'layer') assert.ok(Array.isArray(reply.stages) && reply.stages.length > 0, `${id} missing stages`);
    }
  }

  // Skewb 2D net paint round-trip, solve, and invalid state rejection
  const skewbScr = Twisty.SKEWB.scramble();
  const skewbSt = Twisty.SKEWB.applyMoves(Twisty.SKEWB.solved(), skewbScr);
  const skewbColors = Twisty.skewbNetColors(skewbSt);
  assert.equal(skewbColors.length, 30);
  const skewbRec = Twisty.skewbFromNetColors(skewbColors);
  assert.ok(skewbRec.state, `skewb round-trip failed: ${skewbRec.error}`);
  env.onmessage({ data: { id: 810, puzzle: 'skewb', method: 'fast', state: skewbRec.state } });
  assert.ok(reply.ok, `skewb painted solve failed: ${reply.error}`);
  const skewbSol = Twisty.SKEWB.parse(reply.solution, 1000);
  assert.ok(Twisty.SKEWB.isSolved(Twisty.SKEWB.applyMoves(skewbRec.state, skewbSol.moves)));
  const badSkewb = skewbColors.slice();
  badSkewb[0] = -1;
  assert.equal(Twisty.skewbFromNetColors(badSkewb).error, 'unpainted');

  // Megaminx 2D net paint round-trip and invalid state rejection
  const megaScr = Twisty.MEGAMINX.scramble();
  const megaSt = Twisty.MEGAMINX.applyMoves(Twisty.MEGAMINX.solved(), megaScr);
  const megaColors = Twisty.megaNetColors(megaSt);
  assert.equal(megaColors.length, 132);
  const megaRec = Twisty.megaFromNetColors(megaColors);
  assert.ok(megaRec.state, `megaminx round-trip failed: ${megaRec.error}`);
  assert.deepEqual(Twisty.megaNetColors(megaRec.state), megaColors);
  const badMega = megaColors.slice();
  badMega[0] = (badMega[0] + 1) % 12;
  assert.equal(Twisty.megaFromNetColors(badMega).error, 'count');
});
