const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadPuzzle(id, saved) {
  const writes = [];
  let factory;
  const element = { addEventListener() {} };
  const context = vm.createContext({
    document: { ...element, documentElement: { lang: 'en' } }, window: element,
    get: () => element, button: () => ({}), performance,
    registerBundle(name, create) { assert.equal(name, id); factory = create; },
    read: () => saved, save: (_, state) => writes.push(state),
  });
  const run = code => vm.runInContext(code, context);
  for (const name of ['puzzle-core', 'puzzles-kit', id]) {
    run(fs.readFileSync(require.resolve('../dist/games/' + name + '.js'), 'utf8'));
  }
  return {
    run, writes,
    enter(opts) {
      const [game] = factory(opts);
      game.launch(opts);
      return game;
    },
  };
}

test('direct launches build only the requested board and subsequent launches still restart', () => {
  const saved = { difficulty: 'medium', seed: 'STORED', board: [1, 2, 0], elapsed: 6000 };
  const { run, writes, enter } = loadPuzzle('fifteen', saved);
  const calls = run(`
    const calls = [], generate = Fifteen.generate;
    Fifteen.generate = (difficulty, seed) => {
      calls.push(difficulty + '/' + seed);
      return generate(difficulty, seed);
    };
    calls;
  `);
  const options = { seed: 'LINK' };
  const game = enter(options);
  assert.deepEqual([...calls], ['medium/LINK']);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].elapsed, 0);
  game.launch(options);
  game.launch({ difficulty: 'easy', seed: 'NEW' });
  assert.deepEqual([...calls], ['medium/LINK', 'medium/LINK', 'easy/NEW']);
  assert.equal(writes.at(-1).seed, 'NEW');
});

test('a saved board is reconstructed once without an extra default generation', () => {
  const saved = { difficulty: 'easy', seed: 'FIF42', board: [1, 2, 3, 4, 5, 6, 0, 7, 8] };
  const { run, writes, enter } = loadPuzzle('fifteen', saved);
  run(`
    const generate = Fifteen.generate;
    let count = 0;
    Fifteen.generate = (...args) => { count++; return generate(...args); };
  `);
  assert.equal(enter({}).resumable(), true);
  assert.equal(run('count'), 1);
  assert.equal(writes.length, 0);
});

test('a direct launch bypasses class restoration even with an existing saved game', () => {
  const saved = { game: { difficulty: 'easy', seed: 'STORED' }, elapsed: 8000 };
  const { run, writes, enter } = loadPuzzle('mosaic', saved);
  run(`
    let count = 0;
    Mosaic.Game = class extends Mosaic.Game {
      constructor(...args) { super(...args); count++; }
      static restore() { throw new Error('a direct launch must skip restoration'); }
    };
  `);
  enter({ difficulty: 'easy', seed: 'LINK' });
  assert.equal(run('count'), 1);
  assert.equal(writes[0].game.seed, 'LINK');
  assert.equal(writes[0].elapsed, 0);
});

test('class-based resumes keep the restored board and time, fresh games only inherit difficulty', () => {
  const { run } = loadPuzzle('mosaic');
  const { PuzzleCore, Mosaic } = run('({ PuzzleCore, Mosaic })');
  const original = new Mosaic.Game('medium', 'STORED');
  original.setMark(0, 1);
  const saved = { game: original.toJSON(), elapsed: 4100 };
  const resume = PuzzleCore.openGame({}, saved, Mosaic.Game);
  assert.deepEqual(resume.game.marks, original.marks);
  assert.equal(resume.elapsed, 4100);
  const fresh = PuzzleCore.openGame({ fresh: true }, saved, Mosaic.Game);
  assert.equal(fresh.game.puzzle.difficulty, 'medium');
  assert.equal(fresh.game.canUndo, false);
  assert.equal(fresh.elapsed, 0);
});

for (const name of ['Filling', 'Islands', 'Tracks']) {
  test(name + ' generates once per direct launch or resume', () => {
    const id = name.toLowerCase();
    const direct = loadPuzzle(id, { seed: 'IGNORE', difficulty: 'hard' });
    const instrument = page => page.run(`
      const calls = [], generate = ${name}.generate;
      ${name}.generate = (difficulty, seed) => {
        calls.push(difficulty + '/' + seed);
        return generate(difficulty, seed);
      };
      calls;
    `);
    const calls = instrument(direct);
    direct.enter({ difficulty: 'easy', seed: 'LINK' });
    assert.deepEqual([...calls], ['easy/LINK']);
    const resume = loadPuzzle(id, direct.writes[0]);
    const restored = instrument(resume);
    resume.enter({});
    assert.deepEqual([...restored], ['easy/LINK']);
    assert.equal(resume.writes.length, 0);
  });
}
