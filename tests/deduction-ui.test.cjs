const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const engines = { clues: 'Clues', knights: 'Knights', zebra: 'Zebra', cryptarithm: 'Cryptarithm' };
const readBundle = id => fs.readFileSync(require.resolve('../dist/games/' + id + '.js'), 'utf8');

function openGame(id, saved) {
  class Element {
    events = {};
    addEventListener(name, fn) { this.events[name] = fn; }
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
  const events = {}, intervals = new Set();
  let factory, controls, now = 0;
  const env = vm.createContext({
    portrait: { matches: false }, content: get('#content'),
    modal() { get('dialog').open = true; }, closeModal() { get('dialog').open = false; },
    HTMLElement: Element, get, t: {}, dialog: get('dialog'), performance: { now: () => now },
    document: { documentElement: { lang: 'en' }, createElement: () => new Element(),
      addEventListener(name, fn) { events[name] = fn; } },
    window: {
      setInterval(fn) { intervals.add(fn); return fn; },
      clearInterval(fn) { intervals.delete(fn); },
      addEventListener(name, fn) { events[name] = fn; }, removeEventListener() {},
    },
    registerBundle(_, fn) { factory = fn; },
    read: () => saved, save(_, value) { saved = structuredClone(value); },
    hasSavedProgress: () => !!saved?.resumable, isObject: o => !!o && typeof o === 'object',
    setDifficultyLabel() {}, roundControls(_, options) { controls = options; },
  });
  for (const name of ['puzzle-core', 'deduction-shell', id]) vm.runInContext(readBundle(name), env);
  const engine = env[engines[id]], generate = engine.generate;
  engine.generate = (...args) => { calls.push(args); return generate(...args); };
  return { game: factory()[0], calls, saved: () => saved, events, env, intervals, get,
    sync: () => controls.sync(), advance(ms) { now += ms; } };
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

test('deduction clock counts only foreground play and saves the final fraction of a second', () => {
  const ui = openGame('knights');
  const { game, intervals, advance, events, env } = ui;
  game.render();
  game.render();
  assert.equal(intervals.size, 1);
  advance(1350);
  env.document.hidden = true;
  events.visibilitychange();
  assert.equal(ui.saved().elapsed, 1350);
  assert.equal(intervals.size, 0);
  advance(10000);
  env.document.hidden = false;
  events.visibilitychange();
  advance(300);
  env.dialog.open = true;
  env.dialog.events.toggle();
  advance(20000);
  env.dialog.open = false;
  env.dialog.events.toggle();
  advance(100);
  ui.get('#knightsView').inert = true;
  ui.sync();
  advance(30000);
  ui.get('#knightsView').inert = false;
  ui.sync();
  advance(250);
  events.pagehide();
  assert.equal(ui.saved().elapsed, 2000);
  advance(4000);
  events.pageshow();
  advance(50);
  game.leave();
  assert.equal(ui.saved().elapsed, 2050);
  assert.equal(intervals.size, 0);
  events.pageshow();
  assert.equal(intervals.size, 0);
});

test('each deduction setup exposes one pressed difficulty and launches through the same seed path', () => {
  for (const id of Object.keys(engines)) {
    const ui = openGame(id);
    ui.game.launch({ difficulty: 'easy', seed: 'START' });
    ui.game.render();
    ui.game.newGame();
    const [diff, seedRow, start] = ui.env.content.children[0].children;
    const pressed = () => diff.children.map(button => button['aria-pressed']);
    assert.deepEqual(pressed(), ['true', 'false', 'false']);
    diff.children[1].click();
    assert.deepEqual(pressed(), ['false', 'true', 'false']);
    const [input] = seedRow.children;
    assert.equal(input.value, 'START');
    input.value = 'abc';
    start.click();
    assert.deepEqual(ui.calls, [['easy', 'START'], ['medium', 'abc']]);
    assert.equal(ui.saved().seed, 'ABC');
    assert.equal(ui.env.dialog.open, false);
  }
});

test('Zebra uses the active game key handler and ignores inactive, repeated and composing events', () => {
  const { game, events, env } = openGame('zebra');
  game.launch({ difficulty: 'easy', seed: 'ZEBRA' });
  game.render();
  assert.equal(events.keydown, undefined);
  function key(key, options = {}) {
    const e = { key, ...options, preventDefault() { this.defaultPrevented = true; } };
    game.onKeyDown(e);
    return !!e.defaultPrevented;
  }
  assert.equal(key('h', { repeat: true }), false);
  assert.equal(key('h', { isComposing: true }), false);
  env.dialog.open = true;
  assert.equal(key('h'), false);
  env.dialog.open = false;
  assert.equal(key('h'), true);
  assert.equal(key('Escape'), true);
  assert.equal(key('Escape'), false);
  game.leave();
  assert.equal(key('h'), false);
});
