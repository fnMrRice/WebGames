const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Exercise the real controller and canvas shell together. Only the surrounding
// app, browser events and storage are simulated.
function openPuzzle(id, seed = 'DEMO47') {
  const elements = new Map(), writes = [];
  class Element {
    dataset = {};
    style = {};
    classList = { toggle() {} };
    addEventListener(name, handler) { this[name] = handler; }
    append() {}
    replaceChildren() {}
    setAttribute() {}
    setPointerCapture() {}
    getBoundingClientRect() { return { left: 0, top: 0, width: 480, height: 480 }; }
    getContext() { return null; }
    click() { if (!this.disabled) this.onclick?.(); }
  }
  const get = selector => {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  };
  const document = Object.assign(new Element(), {
    body: new Element(), documentElement: { lang: 'en' }, createElement: () => new Element(),
  });
  let factory;
  const context = vm.createContext({
    document, window: new Element(), HTMLElement: Element, performance,
    get, button: id => get('#' + id), dialog: {}, t: {},
    tone() {}, label() {}, setDifficultyLabel() {}, roundControls() {}, displayTime() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    registerBundle(name, create) { assert.equal(name, id); factory = create; },
    read: () => null, isObject: value => value !== null && typeof value === 'object',
    save(key, state) {
      assert.equal(key, 'puzzle.' + id + '.v1');
      writes.push(JSON.parse(JSON.stringify(state)));
    },
  });
  const run = code => vm.runInContext(code, context);
  for (const name of ['puzzles-kit', id]) {
    run(fs.readFileSync(require.resolve('../dist/games/' + name + '.js'), 'utf8'));
  }
  run("PuzzleCore.randomSeed = () => 'DEMO47'");
  const [game] = factory();
  game.launch({ difficulty: 'easy', seed });
  game.render();
  const key = key => document.keydown({ key, preventDefault() {} });
  const pointer = (name, x, y, pointerId = 1) => get('#pzCanvas')[name]({
    pointerId, clientX: x, clientY: y, button: 0, buttons: name === 'pointerup' ? 0 : 1,
    preventDefault() {},
  });
  function checkResume(expected) {
    assert.equal(game.resumable(), expected, id + ' live state');
    assert.equal(writes.at(-1).resumable, expected, id + ' stored state');
  }
  return { game, get, run, writes, key, pointer, checkResume };
}

test('canvas saves exclude original clues and count changes to magnet slots', () => {
  for (const id of ['towers', 'unequal', 'unruly', 'tracks', 'map']) {
    openPuzzle(id).checkResume(false);
  }
  const { pointer, key, checkResume } = openPuzzle('magnets');
  checkResume(false);
  pointer('pointerdown', 240, 240);
  pointer('pointerup', 240, 240);
  checkResume(true);
  key('z');
  checkResume(false);
});

test('a pencil mark is enough to resume until undone or reset', () => {
  for (const id of ['filling', 'crosssums']) {
    const { key, checkResume, writes } = openPuzzle(id, 'CASE1');
    checkResume(false);
    key('n');
    key('1');
    assert.ok(writes.at(-1).notes.some(Boolean));
    checkResume(true);
    key('z');
    checkResume(false);
    key('2');
    key('r');
    checkResume(false);
  }
});

test('a solved Filling board stops offering resume until a move is undone', () => {
  const { key, pointer, checkResume, run } = openPuzzle('filling', 'CASE1');
  const p = run("Filling.generate('easy', 'CASE1')");
  const cell = Math.floor(448 / Math.max(p.width, p.height));
  for (let i = 0; i < p.solution.length; i++) {
    if (p.givens[i]) continue;
    const x = 240 + (i % p.width + 0.5 - p.width / 2) * cell;
    const y = 240 + (Math.floor(i / p.width) + 0.5 - p.height / 2) * cell;
    pointer('pointerdown', x, y);
    pointer('pointerup', x, y);
    key(String(p.solution[i]));
  }
  checkResume(false);
  key('z');
  checkResume(true);
});
