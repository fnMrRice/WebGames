const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = file => fs.readFileSync(require.resolve('../dist/' + file), 'utf8');
const t = vm.runInNewContext(read('games/cube.js') + '\nTwisty', { registerBundle() {} });
const { PYRAMINX, MASTERMORPHIX, SQ1, SKEWB, MEGAMINX, GEAR } = t;
const puzzles = Object.values(t.PUZZLES);

function random(seed) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}
function parse(p, alg) {
  const result = p.parse(alg);
  assert.ok(result.ok, alg);
  return result.moves;
}

test('twisty: piece meshes, turns, serialized positions and inverse scrambles agree', () => {
  const rand = random(511);
  const pieceCounts = {
    pyraminx: 14, mastermorphix: 26, skewb: 14, sq1: 18, sq2: 16, sq4: 32,
    mirror: 26, megaminx: 62, gear: 26, gearcyl: 26, gearball: 26,
  };
  for (const p of puzzles) {
    const home = p.solved();
    assert.ok(p.isSolved(home));
    assert.equal(p.pieces.length, pieceCounts[p.id], p.id);
    for (const [id, piece] of p.pieces.entries()) {
      assert.equal(piece.id, id);
      assert.ok(piece.stickers.length);
      assert.ok(piece.stickers.every(s => p.colors[s.color] && t.polyArea(s.verts) > 0));
    }
    for (const token of p.quickMoves) {
      const turns = parse(p, token);
      const after = t.tryMoves(p, home, turns);
      assert.ok(after && !p.isSolved(after), token);
      assert.deepEqual(t.tryMoves(p, after, p.invert(turns)), home);
    }
    for (let i = 0; i < 12; i++) {
      const moves = p.scramble(rand);
      const state = t.tryMoves(p, home, moves);
      assert.ok(state);
      assert.deepEqual(p.deserialize(p.serialize(state)), state);
      assert.deepEqual(parse(p, p.format(moves)), moves);
      assert.deepEqual(t.tryMoves(p, state, p.invert(moves)), home);
    }
  }
  assert.ok(MASTERMORPHIX.isSolved(t.tryMoves(MASTERMORPHIX, MASTERMORPHIX.solved(), parse(MASTERMORPHIX, 'x y z'))));
  assert.equal(PYRAMINX.parse('((U R)99)99').ok, false);
  assert.equal(SQ1.parse('(1,) /').ok, false);
});

test('Square notation bounds both integers before normalizing rings and disk parity', () => {
  for (const [id, brackets] of [
    ['sq1', ['()']], ['sq4', ['()', '[]']], ['sq2_6', ['()', '[]', '{}']],
    ['sq0_6', ['()', '[]', '{}']], ['ssq_6', ['()', '[]', '{}', '<>']],
  ]) {
    const p = t.getPuzzle(id);
    for (const [left, right] of brackets) {
      const pair = (u, d) => left + u + ',' + d + right;
      const moves = parse(p, pair(-99, 99));
      assert.ok(t.tryMoves(p, p.solved(), moves).every(Number.isInteger));
      for (const bad of [100, -100, '9'.repeat(309), '-' + '9'.repeat(309)]) {
        for (const command of [pair(bad, 0), pair(0, bad)]) {
          const result = p.parse('/ ' + command);
          assert.equal(result.ok, false, id + ' ' + command);
          assert.equal(result.index, 2);
        }
      }
    }
  }
  assert.equal(t.getPuzzle('ssq_2').parse('<1,0>').ok, false);
  assert.equal(SQ1.format(parse(SQ1, "u2 D'")), '(2,0) (0,-1)');
  assert.equal(SQ1.parse('U100').ok, false);
});

test('gear wheels spin around their outward shafts and land on the next pose', () => {
  let state = GEAR.solved();
  const identity = [0, 0, 0, 1];
  for (const move of parse(GEAR, "R' R U U F' R U' F")) {
    const { spins, extra } = GEAR.animFor(state, move);
    const before = GEAR.poses(state);
    state = GEAR.applyMove(state, move);
    const after = GEAR.poses(state);
    const centers = spins.filter(s => GEAR.pieces[s.meshId].stickers.length === 1);
    assert.equal(centers.length, 4);
    assert.equal(spins.length, 8);
    for (const { meshId, axis, angle } of spins) {
      assert.ok(extra.movingMeshIds.includes(meshId));
      assert.ok(t.vDot(axis, t.vNorm(GEAR.pieces[meshId].homeCenter)) > 0.999999);
      if (GEAR.pieces[meshId].stickers.length === 1) {
        assert.equal(angle, -extra.angle);
        const orbit = t.qMul(t.qFromAxisAngle(extra.axis, extra.angle), before[meshId].quat);
        const end = t.qMul(orbit, t.qFromAxisAngle(axis, angle));
        const dot = end.reduce((sum, v, i) => sum + v * after[meshId].quat[i], 0);
        assert.ok(Math.abs(Math.abs(dot) - 1) < 1e-8);
        continue;
      }
      assert.equal(angle, Math.sign(extra.angle) * Math.PI / 3);
      const end = t.qMul(before[meshId].spin ?? identity, t.qFromAxisAngle(axis, angle));
      const expected = after[meshId].spin ?? identity;
      const dot = end.reduce((sum, v, i) => sum + v * expected[i], 0);
      assert.ok(Math.abs(Math.abs(dot) - 1) < 1e-8);
    }
  }
});

test('gear view renders a reversible turn without snapping at the last frame', async () => {
  const twisty = vm.runInNewContext(read('games/cube.js') + '\nTwisty', {
    registerBundle() {}, THREE: await import('three'), ResizeObserver: class { observe() {} },
  });
  let pixels;
  const canvas = {
    clientWidth: 200, clientHeight: 200, addEventListener() {},
    getContext(type) {
      return type === '2d' ? {
        canvas: this,
        createImageData: (w, h) => ({ width: w, height: h, data: Buffer.alloc(w * h * 4) }),
        putImageData(image) { pixels = Buffer.from(image.data); },
      } : null;
    },
  };
  const view = twisty.createTwistyView(canvas, () => {});
  let state = GEAR.solved();
  view.show(GEAR, state);
  const home = pixels;
  for (const move of parse(GEAR, "R' R")) {
    view.animate(move, 0.5);
    assert.ok(!pixels.equals(home));
    view.animate(move, 1);
    const lastFrame = pixels;
    state = GEAR.applyMove(state, move);
    view.show(GEAR, state);
    assert.ok(pixels.equals(lastFrame));
  }
  assert.ok(pixels.equals(home));
});

test('twisty: every animated end pose matches the logical state, including both SQ-1 pivots', () => {
  const rand = random(7381);
  for (const p of puzzles) {
    let state = p.solved();
    for (const move of p.scramble(rand)) {
      const spec = p.animFor(state, move);
      const poses = p.poses(state);
      assert.ok(spec.movingMeshIds.length > 0);
      state = p.applyMove(state, move);
      for (const { meshId, quat } of p.poses(state)) {
        let before = poses[meshId].quat;
        for (const pivot of [spec, spec.extra]) {
          if (pivot?.movingMeshIds.includes(meshId)) {
            before = t.qMul(t.qFromAxisAngle(pivot.axis, pivot.angle), before);
          }
        }
        const spin = spec.spins?.find(s => s.meshId === meshId);
        if (spin && p.pieces[meshId].stickers.length === 1) {
          before = t.qMul(before, t.qFromAxisAngle(spin.axis, spin.angle));
        }
        const dot = quat.reduce((sum, v, i) => sum + v * before[i], 0);
        assert.ok(Math.abs(dot) > .999999, p.id + ' ' + move.token);
      }
    }
  }
});

test('twisty: blocked SQ-1 cuts are rejected atomically and wraparound corners survive a save', () => {
  const home = SQ1.solved();
  const offset = t.tryMoves(SQ1, home, parse(SQ1, '(-1,1)'));
  assert.equal(t.sq1CanSlash(offset), false);
  assert.equal(t.tryMoves(SQ1, home, parse(SQ1, '(-1,1) / (3,0)')), null);
  assert.deepEqual(SQ1.deserialize(SQ1.serialize(offset)), offset);
  const corrupt = offset.slice();
  [corrupt[0], corrupt[12]] = [corrupt[12], corrupt[0]];
  assert.equal(SQ1.deserialize(SQ1.serialize(corrupt)), null);
  assert.deepEqual(t.tryMoves(SQ1, offset, parse(SQ1, '(1,-1) / /')), home);
});

test('twisty: SQ-1 WASM search handles random and off-slice states after prewarming', () => {
  let reply;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + read('games/cube-worker.js') + '\ncubeWorkerMain();', env);
  env.onmessage({ data: { warmup: 'sq1' } });
  assert.equal(reply, undefined);
  function solve(state) {
    env.onmessage({ data: { id: 1, puzzle: 'sq1', method: 'fast', state } });
    assert.ok(reply.ok, reply.error);
    assert.equal(reply.stages.length, 0);
    const solution = parse(SQ1, reply.solution);
    const end = t.tryMoves(SQ1, state, solution);
    assert.ok(end && SQ1.isSolved(end), reply.solution);
    return solution;
  }

  // A 30° top/bottom offset leaves the slice unaligned; the shortest solution is to undo it.
  const offset = t.tryMoves(SQ1, SQ1.solved(), parse(SQ1, '(-1,1)'));
  assert.equal(t.sq1CanSlash(offset), false);
  assert.equal(solve(offset).length, 1);

  const scrambled = t.tryMoves(SQ1, SQ1.solved(), SQ1.scramble(random(2026)));
  assert.ok(scrambled && !SQ1.isSolved(scrambled));
  const best = solve(scrambled);
  assert.ok(best.length > 0);
});

test('twisty: SQ-0, SQ-2 and super-SQ fast solvers return working solutions', () => {
  let reply, seq = 0;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + read('games/cube-worker.js') + '\ncubeWorkerMain();', env);
  const ids = [
    'sq0_2', 'sq0_3', 'sq0_4', 'sq0_5', 'sq0_6',
    'sq2_2', 'sq2_3', 'sq2_4', 'sq2_5', 'sq2_6',
    'ssq_2', 'ssq_3', 'ssq_4', 'ssq_5', 'ssq_6',
  ];
  const rand = random(8751);
  for (const id of ids) {
    const p = t.getPuzzle(id);
    const states = [t.tryMoves(p, p.solved(), p.scramble(rand))];
    // Odd-layer SQ puzzles also have an equator parity slot.
    if (Number(id.slice(-1)) % 2 === 1) {
      states.push(p.applyMove(p.solved(), parse(p, '/')[0]));
    }
    for (const state of states) {
      env.onmessage({ data: { id: ++seq, puzzle: id, method: 'fast', state } });
      assert.ok(reply.ok, id + ': ' + reply.error);
      assert.equal(reply.stages.length, 0);
      const solution = parse(p, reply.solution);
      const end = t.tryMoves(p, state, solution);
      assert.ok(end && p.isSolved(end), id + ': ' + reply.solution);
    }
  }
});

test('twisty: offline worker solves from positions alone and every returned move is legal', () => {
  let reply, id = 0;
  const env = { atob, TextDecoder, postMessage: value => { reply = value; } };
  vm.runInNewContext('var self = this;\n' + read('games/cube-worker.js') + '\ncubeWorkerMain();', env);
  function check(p, moves, limit = 1000) {
    const state = t.tryMoves(p, p.solved(), moves);
    assert.ok(state);
    env.onmessage({ data: { id: ++id, puzzle: p.id, state } });
    assert.equal(reply.id, id);
    assert.ok(reply.ok, reply.error + ' ' + p.format(moves));
    const solution = parse(p, reply.solution);
    assert.ok(solution.length <= limit);
    const end = t.tryMoves(p, state, solution);
    assert.ok(end && p.isSolved(end), reply.solution);
  }
  for (const p of puzzles) check(p, [], 0);
  check(PYRAMINX, parse(PYRAMINX, 'R'), 1);
  check(PYRAMINX, parse(PYRAMINX, "u b' l r'"), 4);
  check(SKEWB, parse(SKEWB, "r L f d' B U l"), 11);
  check(MASTERMORPHIX, parse(MASTERMORPHIX, 'M'), 1);
  check(MASTERMORPHIX, parse(MASTERMORPHIX, "M E S' x z R F D B U2"));
  check(MASTERMORPHIX, parse(MASTERMORPHIX, "(U R L U2 R' L')2"));
  check(SQ1, parse(SQ1, '/ (1,0)'), 2);
  check(MEGAMINX, parse(MEGAMINX, "U F' r2"), 3);
  check(MEGAMINX, parse(MEGAMINX, "D2' b2 E' D' U2 l' r b' e L' E2 L e2' C2 c D' b2' C' L b C2 D E2 L2'"));
  check(GEAR, parse(GEAR, "R U F U R U R F' R' F' U' R"), 12);
  // Older saves recorded the middle orbit but no roll on the four centers.
  const [right] = parse(GEAR, 'R');
  const legacy = GEAR.applyMove(GEAR.solved(), right);
  const middle = GEAR.animFor(GEAR.solved(), right).extra.movingMeshIds;
  const orbit = legacy[middle.find(i => GEAR.pieces[i].stickers.length === 2)];
  for (const i of middle) {
    if (GEAR.pieces[i].stickers.length === 1) legacy[i] = orbit;
  }
  env.onmessage({ data: { id: ++id, puzzle: GEAR.id, state: legacy } });
  assert.ok(reply.ok, reply.error);
  assert.ok(GEAR.isSolved(t.tryMoves(GEAR, legacy, parse(GEAR, reply.solution))));
  const rand = random(6348);
  for (const p of puzzles) {
    const count = p === SQ1 ? 36 : p === MASTERMORPHIX ? 2 : 6;
    for (let i = 0; i < count; i++) {
      const moves = p.scramble(rand);
      if (p === SQ1) moves.push(t.sq1UdMove(i % 12, Math.floor(i / 3)));
      check(p, moves);
    }
  }
});
