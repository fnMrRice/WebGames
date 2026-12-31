const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const engines = { clues: 'Clues', knights: 'Knights', zebra: 'Zebra', cryptarithm: 'Cryptarithm' };
const readBundle = id => fs.readFileSync(require.resolve('../dist/games/' + id + '.js'), 'utf8');

function openGame(id, saved) {
  class Element {
    children = [];
    style = { setProperty() {} };
    dataset = {};
    classList = { add() {}, remove() {}, toggle() {} };
    append(...items) { this.children.push(...items); }
    appendChild(item) { this.append(item); return item; }
    setAttribute(key, value) { this[key] = value; }
    querySelector() { return null; }
    matches() { return false; }
    click() { this.onclick?.(); }
  }
  const elements = new Map();
  function get(selector) {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  }
  const calls = [];
  let factory;
  const env = vm.createContext({
    HTMLElement: Element, get, t: {}, dialog: get('dialog'), performance,
    document: { documentElement: { lang: 'en' }, createElement: () => new Element() },
    window: { setInterval: () => 1, clearInterval() {}, addEventListener() {}, removeEventListener() {} },
    registerBundle(_, fn) { factory = fn; },
    read: () => saved, save(_, value) { saved = structuredClone(value); },
    hasSavedProgress: () => !!saved?.resumable, isObject: o => !!o && typeof o === 'object',
    setDifficultyLabel() {}, roundControls() {},
  });
  for (const name of ['puzzle-core', 'deduction-shell', id]) vm.runInContext(readBundle(name), env);
  const engine = env[engines[id]], generate = engine.generate;
  engine.generate = (...args) => { calls.push(args); return generate(...args); };
  return { game: factory()[0], calls, saved: () => saved };
}

for (const id of Object.keys(engines)) {
  test(id + ': choose a launch, save or new puzzle before generating exactly once', () => {
    const opened = openGame(id);
    assert.equal(opened.game.resumable(), false);
    assert.equal(opened.calls.length, 0);
    opened.game.render();
    opened.game.render();
    assert.equal(opened.calls.length, 1);
    opened.game.leave();
    const saved = { ...opened.saved(), resumable: true, elapsed: 12000 };

    const resumed = openGame(id, saved);
    assert.equal(resumed.game.resumable(), true);
    assert.equal(resumed.calls.length, 0);
    resumed.game.render();
    resumed.game.leave();
    assert.deepEqual(resumed.calls, [[saved.difficulty, saved.seed]]);
    assert.equal(resumed.saved().elapsed, 12000);

    const linked = openGame(id, saved);
    linked.game.launch({ difficulty: 'medium', seed: 'DIRECT' });
    linked.game.render();
    linked.game.leave();
    assert.deepEqual(linked.calls, [['medium', 'DIRECT']]);
    assert.equal(linked.saved().seed, 'DIRECT');
    assert.equal(linked.saved().elapsed, 0);
  });
}
