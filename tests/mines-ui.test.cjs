const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../dist/games/mines.js'), 'utf8');

function openMines(desktop = true) {
  const saves = [], labels = [], dbEvents = [];
  const frames = [], bitmaps = [];
  let tiles = 0;
  const ctx = {
    save() {}, restore() {}, clip() {}, rect() {}, beginPath() {}, clearRect() {},
    setTransform() {}, resetTransform() {}, roundRect() {}, fill() { tiles++; },
    fillRect() { tiles++; }, drawImage(bitmap) { bitmaps.push(bitmap); },
  };
  function frame() {
    tiles = 0;
    for (const draw of frames.splice(0)) draw(performance.now());
    return tiles;
  }
  const elements = new Map();
  function get(selector) {
    if (!elements.has(selector)) elements.set(selector, {
      addEventListener(type, fn) { this[type] = fn; },
      classList: { add() {}, remove() {}, toggle() {} }, style: { setProperty() {} },
      setAttribute() {}, getContext: () => ctx,
    });
    return elements.get(selector);
  }
  const viewport = get('#mineWindow');
  Object.assign(viewport, {
    clientWidth: 380, clientHeight: 380,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 380, height: 380 }),
  });
  const window = {
    addEventListener(type, fn) { this[type] = fn; }, setInterval() {},
    matchMedia: query => ({ matches: desktop && query.includes('min-width') }),
  };
  // Click the center of a cell on the default 10×10 desktop board.
  function click(i, button = 0) {
    const event = { button, clientX: (i % 10 + .5) * 38, clientY: (Math.floor(i / 10) + .5) * 38 };
    viewport.mousedown(event);
    window.mouseup(event);
  }
  const store = {
    put(record, key) { dbEvents.push(['put', key]); },
    delete(key) { dbEvents.push(['delete', key]); },
  };
  const indexedDB = {
    open() {
      dbEvents.push('open');
      const request = { result: { transaction: () => ({ objectStore: () => store }) } };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
  };
  class Observer { observe() {} }
  const game = vm.runInNewContext(source + '\nminesGame()', {
    window, indexedDB, performance, MutationObserver: Observer, ResizeObserver: Observer,
    document: { documentElement: { lang: 'en' }, body: { dataset: {} }, addEventListener() {} },
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    OffscreenCanvas: class { getContext() { return ctx; } },
    hexToRgb: () => [0, 0, 0], mixHex: a => a,
    get, button: id => get('#' + id), dialog: {}, t: { medium: 'Medium' },
    registerBundle() {}, label() {}, tone() {}, closeModal() {}, onBoardHold() {},
    requestAnimationFrame: fn => frames.push(fn), setDifficultyLabel: (el, level, full) => labels.push(full),
    read: () => null, isObject: value => value !== null && typeof value === 'object',
    save(key, value) { if (key === 'mines.v1') saves.push(JSON.parse(JSON.stringify(value))); },
  });
  game.render();
  return { game, click, saves, labels, dbEvents, count: get('.mine-count b'), frame, viewport, window, bitmaps };
}

test('mines: hover repaints just the cells near the cursor', () => {
  const { frame, viewport } = openMines();
  const full = frame();
  assert.ok(full >= 100);
  for (const x of [30, 65]) {
    viewport.mousemove({ clientX: x, clientY: 30 });
    const painted = frame();
    assert.ok(painted > 0 && painted < full / 2);
  }
  viewport.mousemove({ clientX: 66, clientY: 30 });
  assert.equal(frame(), 0);
});

test('mines: dragging a zoomed-out million-cell board reuses its bitmap', () => {
  const { game, frame, viewport, window, bitmaps } = openMines(false);
  game.launch({ size: 1000 });
  assert.ok(frame() < 10);
  viewport.mousedown({ button: 0, clientX: 190, clientY: 190 });
  window.mousemove({ buttons: 1, clientX: 220, clientY: 190 });
  assert.ok(frame() < 10);
  assert.equal(bitmaps.length, 2);
  assert.equal(bitmaps[0], bitmaps[1]);
});

test('mines: clicks update flags without rebuilding the difficulty label or opening IndexedDB', () => {
  const { click, saves, labels, dbEvents, count } = openMines();
  click(55);
  assert.ok(saves[0].game.open.includes(55));
  assert.equal(count.textContent, '16');
  const covered = saves[0].game.layout[0];
  click(covered, 2);
  assert.deepEqual(saves[1].game.flags, [covered]);
  assert.equal(count.textContent, '15');
  click(covered); // Digging a flagged cell does nothing.
  assert.equal(saves.length, 2);
  click(covered, 2);
  assert.deepEqual(saves[2].game.flags, []);
  assert.equal(count.textContent, '16');
  assert.equal(labels.length, 1);
  assert.deepEqual(dbEvents, []);
});

test('mines: switching back to a small board clears the large save only once', async () => {
  const { game, click, dbEvents } = openMines();
  game.launch({ size: 100, seed: 'large' });
  await new Promise(resolve => setImmediate(resolve));
  game.launch({ size: 10 });
  click(55);
  game.leave();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(dbEvents, ['open', ['put', 'mines.large.v1'], ['delete', 'mines.large.v1']]);
});
