const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const rng = Object.create(Math);
const M = vm.runInNewContext(js.split('const prefs =')[0] + '\nMines', { Math: rng });
const base = new M.Game('normal').board;
const nearby = base.cells.map(i => base.cells.filter(j => i !== j &&
  Math.abs(i % 10 - j % 10) <= 1 && Math.abs(Math.floor(i / 10) - Math.floor(j / 10)) <= 1));

// Independent player. Only use numbers on the screen and the public mine total.
function finish(game) {
  const known = new Set();
  while (!game.over) {
    const before = game.open.size + known.size;
    for (const i of [...game.open, -1]) {
      const group = i < 0 ? base.cells : nearby[i];
      const remaining = (i < 0 ? 16 : game.clue(i)) - group.filter(j => known.has(j)).length;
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
  assert.equal(game.flags.size, 16);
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
  assert.ok(game.guessed && game.layout.has(55));
  assert.equal(game.layout.size, 16);
  assert.deepEqual([...game.open].map(i => game.clue(i)), clues);
  for (const i of game.open) assert.ok(!game.layout.has(i));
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
  assert.equal(M.Game.restore({ ...data, flags: [44] }), undefined);
  assert.equal(M.Game.restore({ ...data, layout: [101] }), undefined);
});
