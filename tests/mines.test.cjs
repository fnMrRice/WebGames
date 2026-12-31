const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const rng = Object.create(Math);
const { Mines: M, explainMineHint, locales } = vm.runInNewContext(
  js.split('const prefs =')[0] + '\n({ Mines, explainMineHint, locales })', { Math: rng }
);
const base = new M.Game('normal').board;

test('hints do not read hidden numbers or accept a flag as a proof', () => {
  const open = new Map([[0, 1]]);
  const visible = {
    board: { side: 5, total: 2 }, cellCount: 25, get openCount() { return open.size; },
    flagCount: 1, isFlag: i => i === 5, isOpen: i => open.has(i),
    clue(i) {
      assert.ok(open.has(i), 'read a hidden number');
      return open.get(i);
    },
    isMine() { throw new Error('answer lookup'); },
  };
  assert.equal(M.findHint(visible), null);
  open.set(1, 1);
  const step = M.findHint(visible);
  assert.equal(step.reason.kind, 'subset');
  assert.equal(step.mine, false);
  assert.ok([2, 7].includes(step.target));
  for (const loc of locales) {
    const text = explainMineHint(step, 5, false, loc).join(' ');
    assert.match(text, /1 − 1 = 0/);
    assert.doesNotMatch(text, /undefined|\{\w+\}/);
  }
  open.set(0, 0);
  const wrong = M.findHint(visible);
  assert.equal(wrong.mine, false);
  assert.equal(wrong.target, 5);
});

test('hint traces solve seeded expert boards and restarting replays a safe opening', () => {
  for (const level of M.levels) {
    const g = new M.Game('expert', 10, level, 'proof');
    const first = M.openSeeded(g);
    const before = [...g.open];
    g.restart();
    assert.deepEqual([...g.open], before);
    assert.equal(g.hit, -1);
    assert.equal(g.clue(first), 0);
    for (let i = 0; !g.over && i < g.cellCount; i++) {
      const step = M.findHint(g);
      assert.ok(step, 'expected a visible deduction');
      assert.equal(g.isMine(step.target), step.mine);
      assert.equal(g.isFlag(step.target), false);
      const lines = explainMineHint(step, 10, false, 'zh-CN');
      assert.ok(lines.length >= 2 && lines.every(line => !/undefined|\{\w+\}/.test(line)));
      if (step.mine) g.flag(step.target);
      else g.reveal(step.target);
    }
    assert.equal(g.won, true);
    assert.equal(M.findHint(g), null);
  }
});

test('leaving a large board while IndexedDB opens preserves the pending save', async () => {
  const saved = { config: { mode: 'normal', side: 100, level: 'medium' }, resumable: true };
  const transactions = [], writes = [];
  const db = {
    transaction(store, mode) {
      transactions.push(mode);
      return { objectStore: () => ({ get: () => ({}), delete: key => writes.push(key) }) };
    },
  };
  const request = { result: db };
  const el = { hidden: true, classList: { remove() {} }, addEventListener() {}, getContext() {} };
  const code = fs.readFileSync(require.resolve('../dist/games/mines.js'), 'utf8');
  const game = vm.runInNewContext(code + '\nminesGame()', {
    performance, indexedDB: { open: () => request }, ResizeObserver: class { observe() {} },
    MutationObserver: class { observe() {} },
    window: { addEventListener() {}, setInterval() {}, matchMedia: () => ({ matches: false }) },
    document: { addEventListener() {} },
    get: () => el, button: () => el, onBoardHold() {}, registerBundle() {},
    read: key => key === 'mines.v1' ? saved : null, save: key => writes.push(key),
    isObject: value => value !== null && typeof value === 'object',
  });
  game.leave();
  request.onsuccess();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(transactions, ['readonly']);
  assert.deepEqual(writes, []);
});

test('restarting a minefield preserves its layout and seed and clears player flags', () => {
  for (const side of [10, 100]) {
    const game = M.create('normal', side, 'medium', 'restart');
    M.openSeeded(game);
    const before = game instanceof M.Game ? [...game.layout] : game.snapshot().mines;
    const covered = Array.from({ length: game.cellCount }, (_, i) => i).find(i => !game.isOpen(i));
    game.flag(covered);
    assert.equal(game.flagCount, 1);
    game.restart();
    assert.equal(game.flagCount, 0);
    assert.ok(game.openCount > 0);
    assert.equal(game.seed, 'restart');
    assert.equal(game.over, false);
    assert.deepEqual(game instanceof M.Game ? [...game.layout] : game.snapshot().mines, before);
  }
});
function neighbors(cells, side) {
  return cells.map(i => cells.filter(j => i !== j &&
    Math.abs(i % side - j % side) <= 1 &&
    Math.abs(Math.floor(i / side) - Math.floor(j / side)) <= 1));
}
const nearby = neighbors(base.cells, base.side);

// Independent player. Only use numbers on the screen and the public mine total.
function finish(game) {
  const { cells, side, total } = game.board;
  const adjacent = neighbors(cells, side);
  const known = new Set();
  while (!game.over) {
    const before = game.open.size + known.size;
    for (const i of [...game.open, -1]) {
      const group = i < 0 ? cells : adjacent[i];
      const remaining = (i < 0 ? total : game.clue(i)) - group.filter(j => known.has(j)).length;
      const unknown = group.filter(j => !game.open.has(j) && !known.has(j));
      if (!remaining) {
        for (const j of unknown) if (!game.open.has(j)) game.reveal(j);
      } else if (remaining === unknown.length) {
        for (const j of unknown) known.add(j);
      }
    }
    assert.ok(game.open.size + known.size > before, 'a guess was required');
  }
  assert.ok(game.won);
  assert.equal(game.flags.size, total);
  for (const i of game.open) assert.ok(!game.layout.has(i));
}

test('every first click opens a zero and permits a no-guess win, including fallback', () => {
  let seed = 314159;
  for (const random of [() => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2**32, () => 0]) {
    rng.random = random;
    for (const i of base.cells) {
      const game = new M.Game('expert');
      game.reveal(i);
      assert.equal(game.layout.size, 16);
      assert.equal(game.clue(i), 0);
      assert.ok(game.open.has(i) && !game.over);
      finish(game);
    }
  }
  rng.random = Math.random;
});

test('all 15 size and difficulty combinations survive reload and can be solved in expert mode', () => {
  let seed = 167;
  rng.random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2**32;
  for (const side of [10, 16, 20, 24, 32]) {
    for (const [level, density] of Object.entries({ easy: .12, medium: .16, hard: .20 })) {
      const game = new M.Game('expert', side, level);
      const first = side * side / 2 + side / 2;
      game.reveal(first);
      assert.equal(game.clue(first), 0);
      assert.equal(game.board.cells.length, side * side);
      assert.equal(game.layout.size, Math.round(side * side * density));
      const saved = M.Game.restore(JSON.parse(JSON.stringify(game)));
      assert.equal(saved.board.side, side);
      assert.equal(saved.board.level, level);
      assert.equal(saved.benchmark, game.benchmark);
      assert.ok(saved.benchmark > 1);
      finish(saved);
    }
  }
  rng.random = Math.random;
});

test('3BV counts disconnected openings and isolated numbers only once', () => {
  assert.equal(base.benchmark(new Set()), 1);
  const wall = new Set(base.cells.filter(i => i % 10 === 5));
  assert.equal(base.benchmark(wall), 2);
  wall.delete(55);
  assert.equal(base.benchmark(wall), 3);
});

function example(mode) {
  const game = new M.Game(mode);
  game.layout = new Set([10, 12, ...base.cells.slice(-14)]);
  for (const i of [0, 1, 2, 3]) game.open.add(i);
  return game;
}

test('normal allows a lucky move, expert changes it into a mine without altering clues', () => {
  const normal = example('normal');
  normal.reveal(55);
  assert.ok(normal.open.has(55));
  const game = example('expert');
  const clues = [...game.open].map(i => game.clue(i));
  game.reveal(55);
  assert.equal(game.hit, 55);
  assert.ok(game.guessed && game.isMine(55));
  assert.equal(game.board.cells.filter(i => game.isMine(i)).length, 16);
  assert.deepEqual([...game.open].map(i => game.clue(i)), clues);
  for (const i of game.open) assert.ok(!game.isMine(i));
});

test('an expert counterexample cannot replace the board on restart or reload', () => {
  const game = new M.Game('expert', 10, 'medium', '2');
  assert.equal(M.openSeeded(game), 27);
  const initial = game.toJSON();
  game.reveal(0);
  assert.ok(game.guessed && game.isMine(0));
  assert.deepEqual(game.toJSON().layout, initial.layout);
  game.restart();
  assert.equal(game.isMine(0), false);
  assert.deepEqual(game.toJSON(), initial);
  game.flag(initial.layout[0]);
  const restored = M.Game.restore(JSON.parse(JSON.stringify(game)));
  assert.deepEqual(restored.toJSON(), game.toJSON());
  assert.equal(restored.benchmark, game.benchmark);
  finish(restored);
});

test('expert accepts overlapping deductions even without flags', () => {
  const game = example('expert');
  assert.deepEqual([...game.open].map(i => game.clue(i)), [1, 2, 1, 1]);
  game.reveal(11);
  assert.ok(game.open.has(11) && !game.over);
  game.reveal(12);
  assert.equal(game.hit, 12);
});

test('flags cannot manufacture proof, even when opening a number', () => {
  for (const chord of [false, true]) {
    const game = example('expert');
    game.open = new Set([0]);
    game.flag(10);
    game.reveal(10);
    assert.equal(game.hit, -1);
    game.reveal(chord ? 0 : 1);
    assert.equal(game.hit, 1);
    assert.equal(game.clue(0), 1);
  }
});

test('the total can rule out a mine outside all visible clues', () => {
  const game = new M.Game('expert');
  game.layout = new Set([...base.cells.slice(0, 10), ...base.cells.slice(20, 26)]);
  game.open = new Set(base.cells.slice(0, 50).filter(i => !game.layout.has(i)));
  assert.equal(base.withMine(game.layout, game.open, 99), null);
});

test('expert decisions agree with exhaustive enumeration of a 3×4 hidden corner', () => {
  // The revealed neighbors of each isolated mine force these 12 positions.
  const fixed = [0, 2, 4, 6, 8, 20, 22, 24, 26, 28, 40, 42];
  const corner = [76, 77, 78, 79, 86, 87, 88, 89, 96, 97, 98, 99];
  const open = new Set(base.cells.filter(i => !fixed.includes(i) && !corner.includes(i)));
  const border = [...open].filter(i => nearby[i].some(j => corner.includes(j)));
  const signature = layout => border.map(i => nearby[i].filter(j => layout.has(j)).length).join('');
  const groups = new Map();
  for (let mask = 0; mask < 2 ** corner.length; mask++) {
    const mines = corner.filter((_, bit) => mask & (1 << bit));
    if (mines.length !== 4) continue;
    const layout = new Set([...fixed, ...mines]);
    const key = signature(layout);
    if (!groups.has(key)) groups.set(key, { layout, possible: new Set() });
    for (const i of mines) groups.get(key).possible.add(i);
  }
  for (const [key, { layout, possible }] of groups) {
    for (const i of corner) {
      const witness = base.withMine(layout, open, i);
      assert.equal(!!witness, possible.has(i), 'clues ' + key + ', target ' + i);
      if (!witness) continue;
      assert.ok(witness.has(i));
      assert.equal(witness.size, 16);
      assert.equal(signature(witness), key);
      for (const j of fixed) assert.ok(witness.has(j));
      for (const j of open) assert.ok(!witness.has(j));
    }
  }
});

test('restore preserves play and rejects corrupted saves', () => {
  const game = new M.Game('expert');
  game.reveal(44);
  game.flag([...game.layout][0]);
  const data = JSON.parse(JSON.stringify(game));
  assert.equal(JSON.stringify(M.Game.restore(data)), JSON.stringify(data));
  const { side, level, ...legacy } = data;
  assert.equal(JSON.stringify(M.Game.restore(legacy)), JSON.stringify(data));
  assert.equal(M.Game.restore({ ...data, side: 11 }), undefined);
  assert.equal(M.Game.restore({ ...data, level: 'unknown' }), undefined);
  assert.equal(M.Game.restore({ ...data, flags: [44] }), undefined);
  assert.equal(M.Game.restore({ ...data, layout: [101] }), undefined);
});

test('custom large boards up to 1000x1000 generate safely and support reveal and flag', () => {
  assert.deepEqual([...M.sizes], [10, 25, 50, 200, 500]);
  for (const side of M.sizes) {
    const g = M.create('normal', side, 'medium');
    g.reveal(Math.floor(side / 2) * side + Math.floor(side / 2));
    assert.equal(g.hit, -1);
  }
  const game = M.create('normal', 1000, 'medium');
  assert.equal(game.board.side, 1000);
  assert.equal(game.cellCount, 1_000_000);
  assert.equal(game.board.total, 160_000);
  const center = 500 * 1000 + 500;
  game.reveal(center);
  assert.equal(game.hit, -1);
  assert.equal(game.clue(center), 0);
  assert.ok(game.openCount >= 9);
  const covered = center + 50;
  if (!game.isOpen(covered)) {
    game.flag(covered);
    assert.ok(game.isFlag(covered));
    assert.equal(game.flagCount, 1);
  }
  const snap = game.snapshot();
  assert.equal(snap.mines.length, 125_000);
  assert.equal(snap.opened.length, 125_000);
  assert.equal(snap.flagged.length, 125_000);
  const restored = M.LargeGame.restoreSnapshot(snap);
  assert.ok(restored);
  assert.equal(restored.openCount, game.openCount);
  assert.equal(restored.flagCount, game.flagCount);
  assert.equal(restored.clue(center), 0);
  assert.equal(restored.isFlag(covered), game.isFlag(covered));
  assert.equal(M.LargeGame.restoreSnapshot({ ...snap, mines: new Uint8Array(10) }), undefined);
});

test('seeded mines games reproduce identical start cell and layout for small and large boards', () => {
  for (const side of [16, 100]) {
    const a = M.create('normal', side, 'medium', 'daily-seed-42');
    const b = M.create('normal', side, 'medium', 'daily-seed-42');
    const c = M.create('normal', side, 'medium', 'other-seed-99');
    const startA = M.openSeeded(a);
    const startB = M.openSeeded(b);
    M.openSeeded(c);
    assert.equal(startA, startB);
    assert.equal(a.openCount, b.openCount);
    assert.ok(a.openCount > 0 && a.hit === -1);
    for (let i = 0; i < a.cellCount; i++) {
      assert.equal(a.isMine(i), b.isMine(i));
      assert.equal(a.isOpen(i), b.isOpen(i));
    }
    let diffs = 0;
    for (let i = 0; i < a.cellCount; i++) if (a.isMine(i) !== c.isMine(i)) diffs++;
    assert.ok(diffs > 0);
  }
});

test('large snapshots isolate live state and preserve flags across byte boundaries', () => {
  const game = M.create('normal', 33, 'medium', 'bits');
  for (const i of [0, 7, 8, 1088]) game.flag(i);
  const snap = game.snapshot();
  game.flag(7);
  assert.equal(snap.flagged[0], 0x81);
  assert.equal(snap.flagged[1], 1);
  assert.equal(snap.flagged.at(-1), 1);
  snap.flagged[136] = 0xff; // Only one bit of the last byte belongs to the board.
  const restored = M.LargeGame.restoreSnapshot(snap);
  snap.flagged.fill(0);
  assert.equal(restored.flagCount, 4);
  assert.equal(restored.snapshot().flagged.at(-1), 1);
  for (const i of [0, 7, 8, 1088]) assert.ok(restored.isFlag(i));
  assert.ok(!game.isFlag(7) && game.isFlag(0));
});

test('large snapshots reject conflicting cells and winning marks every mine', () => {
  const game = M.create('normal', 33, 'hard', 'bits');
  game.reveal(544);
  const snap = game.snapshot();
  assert.equal(M.LargeGame.restoreSnapshot({ ...snap, opened: snap.mines }), undefined);
  snap.flagged[544 >> 3] = 1;
  assert.equal(M.LargeGame.restoreSnapshot(snap), undefined);
  for (let i = 0; i < game.cellCount; i++) if (!game.isMine(i) && !game.isOpen(i)) game.reveal(i);
  assert.ok(game.won);
  assert.equal(game.flagCount, game.board.total);
  assert.deepEqual(game.snapshot().flagged, snap.mines);
});
