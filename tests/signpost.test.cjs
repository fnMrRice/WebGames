const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const js = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8');
const document = { documentElement: { lang: 'en' } };
const env = vm.runInNewContext(js.split('const prefs =')[0] + '\n({ Signpost })', { Math, document });
const SP = env.Signpost;

test('Signpost: derive each link without an answer key and refute its omission', () => {
  for (const difficulty of SP.DIFFICULTIES) for (const seed of ['AUD0', 'AUD1', 'AUD2']) {
    const p = SP.generate(difficulty, seed);
    for (const field of ['solutionOrder', 'solutionNext']) {
      Object.defineProperty(p, field, { get() { throw Error('Attempted answer lookup'); } });
    }
    const game = new SP.Game(difficulty, seed, p);
    for (let step = 1; step < p.width * p.height; step++) {
      const before = game.next.slice();
      const hint = game.hint();
      assert.ok(hint && hint.on && hint.kind !== 'example');
      assert.match(hint.reason, /R\d+C\d+/);
      assert.deepEqual(game.next, before);
      const { from, to } = hint;
      const opposite = SP.countSolutions(p.width, p.height, p.dirs, p.givens, 1, 22000,
        { next: before, edge: { from, to, on: false } });
      assert.equal(opposite.truncated, false);
      assert.equal(opposite.count, 0);
      assert.ok(game.link(from, to));
    }
    assert.ok(game.won);
    assert.equal(SP.explain(game), null);
  }
});

test('Signpost: a false link conflicts even without any other player marks', () => {
  const game = new SP.Game('easy', 'AUD1');
  const p = game.puzzle;
  const from = p.dirs.findIndex((dir, i) => SP.rayTargets(p.width, p.height, i, dir).length > 1);
  const to = SP.rayTargets(p.width, p.height, from, p.dirs[from]).find(i => i !== p.solutionNext[from]);
  assert.ok(game.link(from, to));
  const fix = SP.explain(game);
  assert.equal(fix.action, 'unlink');
  assert.equal(fix.kind, 'contradiction');
  assert.equal(fix.from, from);
  assert.equal(fix.to, to);
  assert.equal(SP.countSolutions(p.width, p.height, p.dirs, p.givens, 1, 0, { next: game.next }).truncated, true);
});

test('Signpost: two viable continuations are explicitly presented as a choice', () => {
  const dirs = [6,6,6,6,2,0,3,3,2,2,-1,1,2,3,4,3];
  const givens = [0,0,0,0,0,0,0,0,0,0,16,0,0,0,1,0];
  const game = new SP.Game('easy', '', { width: 4, height: 4, dirs, givens });
  game.next = [8,-1,10,11,1,0,-1,-1,2,-1,-1,7,-1,12,15,13];
  const hint = game.hint();
  assert.equal(hint.kind, 'example');
  for (const on of [true, false]) {
    const edge = { from: hint.from, to: hint.to, on };
    assert.equal(SP.countSolutions(4, 4, dirs, givens, 1, 22000, { next: game.next, edge }).count, 1);
  }
  for (const [lang, text] of Object.entries({ en: 'not proven', 'zh-CN': '未证明', 'zh-TW': '未證明', ja: '一例' })) {
    document.documentElement.lang = lang;
    assert.ok(SP.explain(game).reason.includes(text));
  }
  document.documentElement.lang = 'en';
});

test('Signpost generates deterministic, uniquely solvable arrow chains across all difficulties', () => {
  const seeds = ['WAY01', 'SIGN42', 'PATH9'];
  for (const diff of SP.DIFFICULTIES) {
    for (const seed of seeds) {
      const p1 = SP.generate(diff, seed);
      const p2 = SP.generate(diff, seed);
      assert.deepEqual(p1, p2);

      const st = SP.evaluate(p1, p1.solutionNext);
      assert.equal(st.solved, true, `${diff}:${seed} solution must solve signpost`);
      assert.equal(st.errorCount, 0);

      const check = SP.countSolutions(p1.width, p1.height, p1.dirs, p1.givens, 2);
      assert.equal(check.count, 1, `${diff}:${seed} must have unique solution`);
    }
  }
});

test('Signpost linking, hints, undo, and save/restore work cleanly', () => {
  const game = new SP.Game('easy', 'DEMO59');
  const first = game.puzzle.solutionOrder[0];
  const second = game.puzzle.solutionOrder[1];
  assert.equal(game.link(first, second), true);
  assert.equal(game.next[first], second);

  const restored = SP.Game.restore(JSON.parse(JSON.stringify(game.toJSON())));
  assert.ok(restored);
  assert.equal(restored.next[first], second);
  assert.equal(SP.Game.restore({ v: 1, difficulty: 'easy', seed: 'A', next: [999] }), null);

  let guard = 0;
  while (!restored.won && guard++ < 80) {
    const h = restored.hint();
    assert.ok(h);
    if (h.action === 'link') assert.equal(restored.link(h.from, h.to), true);
    else assert.equal(restored.unlink(h.from), true);
  }
  assert.equal(restored.won, true);
  assert.equal(restored.undo(), true);
  assert.equal(restored.won, false);
  restored.reset();
  assert.equal(restored.started, false);
});
