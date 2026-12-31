const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Exercise the real controller and canvas shell together. Only the surrounding
// app, browser events and storage are simulated.
function openPuzzle(id, seed = 'DEMO47') {
  const elements = new Map(), writes = [];
  const frames = new Map(), timers = new Map();
  let now = 0, taskId = 0;
  const stats = { draws: 0, validations: 0, styles: 0 };
  const drawing = new Proxy({ clearRect() { stats.draws++; } }, {
    get: (ctx, prop) => ctx[prop] ?? (() => {}),
  });
  class Observer {
    constructor(callback) { this.callback = callback; }
    observe(element) { element.notify = this.callback; }
  }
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
    getContext() { return drawing; }
    click() { if (!this.disabled) this.onclick?.(); }
  }
  const get = selector => {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  };
  const document = Object.assign(new Element(), {
    body: new Element(), documentElement: { lang: 'en' }, createElement: () => new Element(),
  });
  const window = Object.assign(new Element(), {
    setTimeout(callback, delay) {
      timers.set(++taskId, { due: now + delay, callback });
      return taskId;
    },
    clearTimeout(id) { timers.delete(id); },
  });
  const dialog = new Element();
  function advance(ms = 16) {
    now += ms;
    for (const [id, timer] of [...timers]) {
      if (timer.due <= now && timers.delete(id)) timer.callback();
    }
    for (const [id, cb] of [...frames]) if (frames.delete(id)) cb(now);
  }
  let factory;
  const context = vm.createContext({
    AbortController,
    document, window, HTMLElement: Element, performance: { now: () => now }, stats,
    MutationObserver: Observer, ResizeObserver: Observer,
    getComputedStyle() { stats.styles++; return { getPropertyValue: () => '' }; },
    get, button: id => get('#' + id), dialog, t: {},
    tone() {}, label() {}, setDifficultyLabel() {}, roundControls() {},
    displayTime(el, value) { el.textContent = value; },
    requestAnimationFrame(cb) { frames.set(++taskId, cb); return taskId; },
    cancelAnimationFrame(id) { frames.delete(id); },
    registerBundle(name, create) { assert.equal(name, id); factory = create; },
    read: () => null, isObject: value => value !== null && typeof value === 'object',
    save(key, state) {
      assert.equal(key, 'puzzle.' + id + '.v1');
      writes.push(JSON.parse(JSON.stringify(state)));
    },
  });
  const run = code => vm.runInContext(code, context);
  for (const name of ['puzzle-core', 'puzzles-kit', id]) {
    run(fs.readFileSync(require.resolve('../dist/games/' + name + '.js'), 'utf8'));
  }
  run('Math.random = () => 0');
  if (id === 'filling') run(`
    const validate = Filling.validate;
    Filling.validate = (...args) => { stats.validations++; return validate(...args); };
  `);
  const options = { difficulty: 'easy', seed };
  const [game] = factory(options);
  game.launch(options);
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
  return { game, get, run, writes, key, pointer, checkResume,
    advance, stats, frames, timers, document, window, dialog };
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

test('selecting and erasing an empty cell do not commit, a digit writes exactly once', () => {
  const { key, get, writes, pointer } = openPuzzle('filling', 'CASE1');
  assert.equal(writes.length, 1);
  pointer('pointerdown', 50, 50);
  pointer('pointerup', 50, 50);
  key('ArrowRight');
  key('ArrowLeft');
  key('Delete');
  assert.equal(writes.length, 1);
  assert.equal(get('#pzUndo').disabled, true);
  key('2');
  assert.equal(writes.length, 2);
  assert.equal(writes[1].values[0], 2);
  key('z');
  assert.equal(writes.length, 3);
  assert.equal(writes[2].values[0], 0);
  assert.equal(get('#pzUndo').disabled, true);
});

test('Untangle commits a drag only on release and enables the first undo immediately', () => {
  const { pointer, key, get, writes, checkResume } = openPuzzle('untangle');
  const point = writes[0].points[0];
  const x = 16 + point.x * 448, y = 16 + point.y * 448;
  pointer('pointerdown', x, y);
  for (let i = 1; i <= 10; i++) pointer('pointermove', x + i, y + i);
  pointer('pointerup', x, y, 2);
  assert.equal(writes.length, 1);
  pointer('pointerup', x + 10, y + 10);
  pointer('lostpointercapture', x, y);
  assert.equal(writes.length, 2);
  assert.notDeepEqual(writes[1].points, writes[0].points);
  assert.equal(get('#pzUndo').disabled, false);
  key('z');
  assert.deepEqual(writes[2].points, writes[0].points);
  checkResume(false);
});

test('cancel, loss of capture and leaving the game roll back the active preview', () => {
  const { pointer, get, writes, game, checkResume } = openPuzzle('untangle');
  const point = writes[0].points[0];
  const x = 16 + point.x * 448, y = 16 + point.y * 448;
  for (const cancel of ['pointercancel', 'lostpointercapture']) {
    pointer('pointerdown', x, y);
    pointer('pointermove', 230, 230);
    pointer(cancel, 230, 230);
    pointer('pointerup', 230, 230);
    assert.equal(writes.length, 1);
    assert.equal(get('#pzUndo').disabled, true);
    checkResume(false);
  }
  pointer('pointerdown', x, y);
  pointer('pointermove', 230, 230);
  game.leave();
  assert.deepEqual(writes.at(-1).points, writes[0].points);
});

test('multiple marks in one stroke stay one step even after restoring the save', () => {
  const { pointer, key, writes, run, checkResume } = openPuzzle('mosaic');
  pointer('pointerdown', 52, 52);
  pointer('pointermove', 145, 52);
  pointer('pointermove', 240, 52);
  assert.equal(writes.length, 1);
  pointer('pointerup', 240, 52);
  assert.equal(writes.length, 2);
  const state = writes[1].game;
  assert.equal(state.marks.filter(Boolean).length, 3);
  const restored = run('Mosaic.Game').restore(state);
  assert.equal(restored.undo(), true);
  assert.ok(restored.marks.every(m => m === 0));
  assert.equal(restored.canUndo, false);
  pointer('pointerdown', 52, 52);
  pointer('pointermove', 145, 52);
  pointer('pointercancel', 145, 52);
  assert.equal(writes.length, 2);
  key('z');
  checkResume(false);
});

test('retracing a line does not create an empty undo step', () => {
  for (const id of ['pearl', 'tracks']) {
    const { run } = openPuzzle(id);
    const Game = run(id === 'pearl' ? 'Pearl.Game' : 'Tracks.Game');
    const game = new Game('easy', 'DEMO47');
    const initial = game.edges.slice();
    const [a, b] = initial.flatMap((edge, i) => edge ? [] : [i]);
    game.beginStroke();
    game.setEdge(a, 1);
    game.setEdge(a, 0);
    assert.equal(game.endStroke(true), false);
    assert.equal(game.canUndo, false);
    game.beginStroke();
    game.setEdge(a, 1);
    game.setEdge(b, 1);
    assert.equal(game.endStroke(true), true);
    const restored = Game.restore(game.toJSON());
    assert.equal(restored.undo(), true);
    assert.deepEqual(restored.edges, initial);
    assert.equal(restored.canUndo, false);
  }
});

test('idle, selection, resize and theme changes reuse one Filling evaluation per board', () => {
  const { key, advance, stats, get, frames, document, window } = openPuzzle('filling', 'CASE1');
  advance(0);
  assert.deepEqual(stats, { draws: 1, validations: 1, styles: 1 });
  key('1');
  advance(0);
  assert.deepEqual(stats, { draws: 2, validations: 2, styles: 1 });
  for (let i = 0; i < 60; i++) advance(17);
  assert.equal(get('#pzTime').textContent, '00:01');
  assert.deepEqual(stats, { draws: 2, validations: 2, styles: 1 });
  key('ArrowRight');
  key('ArrowLeft');
  window.devicePixelRatio = 2;
  window.resize();
  get('#pzBoard').notify();
  document.body.dataset.mode = 'dark';
  document.body.notify();
  assert.equal(frames.size, 1);
  advance();
  assert.equal(get('#pzCanvas').width, 960);
  assert.deepEqual(stats, { draws: 3, validations: 2, styles: 2 });
  key(' ');
  for (let i = 0; i < 60; i++) advance(17);
  assert.deepEqual(stats, { draws: 3, validations: 2, styles: 2 });
});

test('time excludes pause, dialogs and hidden pages and is saved once on suspension', () => {
  const { key, advance, get, document, dialog, window, writes, timers, frames } = openPuzzle('filling');
  key('2');
  advance(750);
  key(' ');
  advance(5000);
  key(' ');
  advance(350);
  assert.equal(get('#pzTime').textContent, '00:01');
  dialog.open = true;
  dialog.notify();
  advance(4000);
  assert.equal(timers.size + frames.size, 0);
  dialog.open = false;
  dialog.notify();
  advance(1800);
  document.hidden = true;
  document.visibilitychange();
  assert.equal(writes.at(-1).elapsed, 2900);
  window.pagehide();
  assert.equal(writes.length, 3);
  advance(90000);
  assert.equal(timers.size + frames.size, 0);
  window.pageshow();
  document.hidden = false;
  document.visibilitychange();
  advance(2200);
  assert.equal(get('#pzTime').textContent, '00:05');
  window.pagehide();
  assert.equal(writes.at(-1).elapsed, 5100);
});

test('static highlights redraw once on expiry, pulses stop when paused or expired', () => {
  const still = openPuzzle('filling', 'CASE1');
  still.key('h');
  still.advance(0);
  assert.equal(still.frames.size, 0);
  still.advance(2500);
  assert.equal(still.stats.draws, 1);
  still.advance(100);
  assert.equal(still.stats.draws, 2);
  assert.equal(still.frames.size + still.timers.size, 0);

  const pulse = openPuzzle('lightup');
  pulse.key('h');
  pulse.advance(0);
  assert.equal(pulse.frames.size, 1);
  pulse.key(' ');
  pulse.advance(2000);
  assert.equal(pulse.frames.size, 0);
  pulse.key(' ');
  pulse.advance(100);
  assert.equal(pulse.frames.size, 1);
  pulse.advance(3900);
  assert.equal(pulse.frames.size, 0);
  assert.equal(pulse.stats.draws, 3);
  pulse.key('h');
  pulse.game.leave();
  assert.equal(pulse.frames.size + pulse.timers.size, 0);
});
