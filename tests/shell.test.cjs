const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const core = fs.readFileSync(require.resolve('../dist/core.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
const descendants = element => element.children.flatMap(child => [child, ...descendants(child)]);

// Run the real shell and catalog. Tests control when each lazy resource finishes.
function openPage(route, saves = new Map()) {
  const location = new URL(route, 'https://example.org/WebGames/index.html');
  const history = {}, writes = [], events = {}, assets = [], calls = [];
  for (const method of ['pushState', 'replaceState']) {
    history[method] = (_, title, url) => {
      location.href = new URL(url, location).href;
      writes.push(method);
    };
  }
  class Element {
    children = [];
    dataset = {};
    style = { setProperty() {} };
    classList = { toggle() {}, remove() {} };
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
    setAttribute(key, value) { this[key] = value; }
    insertAdjacentHTML() {}
    addEventListener() {}
    closest() { return null; }
    getBoundingClientRect() { return { width: 480, height: 480 }; }
    getContext() { return null; }
    click() { if (!this.disabled) this.onclick?.(); }
    showModal() { this.open = true; }
    close() { this.open = false; }
    remove() { this.removed = true; }
  }
  const elements = new Map();
  function get(selector) {
    if (selector.startsWith('meta[') || selector.startsWith('link[')) return null;
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  }
  const keys = [];
  const document = {
    body: new Element(), documentElement: new Element(), head: { append: el => assets.push(el) },
    createElement: () => new Element(), querySelector: get, querySelectorAll: () => [],
    addEventListener(name, callback) { if (name === 'keydown') keys.push(callback); },
  };
  const context = vm.createContext({
    location, history, document, URL, URLSearchParams, navigator: { languages: ['en'] },
    HTMLElement: Element, performance, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    localStorage: { getItem: key => saves.get(key) ?? null, setItem: (key, value) => saves.set(key, value) },
    matchMedia: () => ({ addEventListener() {} }),
    window: { scrollTo() {}, addEventListener: (name, callback) => { events[name] = callback; } },
    console: { error() {} },
  });
  const { registerBundle, messages, catalog } = vm.runInContext(core + '\n({ registerBundle, messages, catalog: createCatalog() })', context);
  const keyDown = key => keys.forEach(fn => fn({ key, preventDefault() {} }));
  async function loadAssets(...paths) {
    for (const path of paths) {
      const asset = assets.at(-1);
      assert.equal(asset.src ?? asset.href, path);
      if (asset.src) vm.runInContext(fs.readFileSync(require.resolve('../' + path), 'utf8'), context);
      asset.onload();
      await settle();
    }
  }
  function navigate(href) {
    location.href = new URL(href, location).href;
    events.popstate();
    events.hashchange();
  }
  async function load(bundle, ...ids) {
    assert.equal(assets.at(-1).src, 'dist/games/' + bundle + '.js');
    registerBundle(bundle, () => ids.map(id => ({
      id, view: catalog.find(entry => entry.id === id).view,
      title: () => id, preview: () => new Element(), resumable: () => false,
      launch: options => calls.push('launch ' + id + ' ' + options.seed),
      render: () => calls.push('render ' + id), leave: () => calls.push('leave ' + id),
    })));
    assets.at(-1).onload();
    await settle();
  }
  return { get, location, writes, assets, calls, navigate, load, loadAssets, keyDown, messages: messages.en };
}

test('each canvas game loads its explanation with the lazy kit and leaves saves untouched', async () => {
  const games = [
    'lightup', 'tents', 'loopy', 'bridges', 'mosaic', 'rectangles', 'pearl', 'islands',
    'singles', 'dominosa', 'flip', 'stars', 'galaxies', 'signpost', 'net', 'tracks',
    'magnets', 'range', 'palisade', 'untangle', 'flood', 'fifteen', 'towers', 'unequal',
    'calcudoku', 'unruly', 'crosssums', 'filling', 'undead', 'map',
  ];
  for (const id of games) {
    const saves = new Map();
    const page = openPage('?seed=EVIDENCE#' + id, saves);
    await page.loadAssets('static/styles/puzzles.css', 'dist/games/puzzles-kit.js', 'dist/games/' + id + '.js');
    assert.equal(page.get('#puzzleView').hidden, false, id);
    const before = Array.from(saves);
    page.get('#pzHint').click();
    const message = page.get('#puzzleView .pz-message p').textContent;
    assert.ok(message?.length > 35 && /\n/.test(message), id + ' — ' + message);
    assert.doesNotMatch(message, /undefined|NaN|\{[a-z]+\}/, id);
    assert.deepEqual(Array.from(saves), before, id);
  }
});

test('Fifteen keyboard moves respect pause, update the win overlay and restore undo after reload', async () => {
  const slot = 'mountain.puzzle.fifteen.v1';
  const board = [1, 2, 3, 4, 5, 6, 0, 7, 8];
  const saves = new Map([[slot, JSON.stringify({ seed: 'FIF42', difficulty: 'easy', board })]]);
  async function open() {
    const page = openPage('#fifteen', saves);
    await page.loadAssets('static/styles/puzzles.css', 'dist/games/puzzles-kit.js', 'dist/games/fifteen.js');
    assert.equal(page.get('#puzzleView').hidden, false);
    return page;
  }
  const first = await open();
  first.keyDown(' ');
  first.keyDown('ArrowLeft');
  assert.deepEqual(JSON.parse(saves.get(slot)).board, board);
  first.keyDown(' ');
  first.keyDown('ArrowLeft');
  assert.equal(first.get('#pzStatValue').textContent, '1');
  assert.equal(JSON.parse(saves.get(slot)).resumable, true);
  const { get, keyDown } = await open();
  assert.equal(get('#pzUndo').disabled, false);
  assert.equal(get('#pzStatValue').textContent, '1');
  keyDown('ArrowLeft');
  assert.equal(get('#pzOverlay').hidden, false);
  assert.equal(get('#roundTimer').disabled, true);
  assert.equal(JSON.parse(saves.get(slot)).resumable, false);
  keyDown('z');
  keyDown('z');
  assert.deepEqual(JSON.parse(saves.get(slot)).board, board);
  assert.equal(get('#pzOverlay').hidden, true);
  assert.equal(get('#pzUndo').disabled, true);
});

test('both Home controls clear deep-link parameters and keep category and unrelated query in one history entry', async () => {
  for (const menu of [true, false]) {
    const link = '?game=sudoku&seed=ABC&notes=1&cat=numbers&source=bookmark';
    const { get, location, writes, calls, navigate, load } = openPage(link);
    await settle();
    await load('sudoku', 'sudoku');
    if (menu) {
      get('#settings').onclick();
      descendants(get('#content')).find(el => el.innerHTML?.includes('#backIcon')).onclick();
    } else {
      get('#back').onclick({ preventDefault() {} });
    }
    assert.equal(get('dialog').open, false);
    assert.equal(get('#lobby').hidden, false);
    assert.equal(location.search + location.hash, '?source=bookmark#?cat=numbers');
    assert.deepEqual(writes, ['pushState']);
    navigate(link);
    assert.deepEqual(calls, ['launch sudoku ABC', 'render sudoku', 'leave sudoku', 'launch sudoku ABC', 'render sudoku']);
  }
});

test('an unknown game query does not override the next lobby selection', async () => {
  const { get, navigate, location, load } = openPage('?game=unknown&source=bookmark&seed=ABC');
  assert.equal(get('#lobby').hidden, false);
  assert.equal(location.search, '?source=bookmark');
  navigate('#sudoku');
  await settle();
  await load('sudoku', 'sudoku');
  assert.equal(get('#sudoku').hidden, false);
});

test('failed resources release the route and can be retried without reloading successful dependencies', async () => {
  const { get, location, writes, assets, navigate, load, messages } = openPage('?g=loopy&cat=loops&d=1&ref=x');
  async function retry(failure) {
    const failed = assets.at(-1);
    failed[failure]();
    await settle();
    assert.equal(failed.removed, true);
    assert.equal(get('#lobby').hidden, false);
    assert.equal(get('#notice').textContent, messages.loadFailed);
    assert.equal(location.search + location.hash, '?ref=x#?cat=loops');
    navigate(descendants(get('#lobby')).find(el => el.href === '#loopy').href);
    await settle();
  }
  await retry('onerror'); // Stylesheet
  assets.at(-1).onload();
  await settle();
  assets.at(-1).onload(); // Shared puzzles-kit.js
  await settle();
  await retry('onerror'); // Game script
  await retry('onload'); // Script loaded but failed to register its bundle
  await load('loopy', 'loopy');
  assert.deepEqual(writes, ['replaceState', 'replaceState', 'replaceState']);
  assert.deepEqual(assets.map(el => el.src ?? el.href), [
    'static/styles/puzzles.css', 'static/styles/puzzles.css', 'dist/games/puzzles-kit.js',
    'dist/games/loopy.js', 'dist/games/loopy.js', 'dist/games/loopy.js',
  ]);
  assert.equal(get('#notice').hidden, true);
  assert.equal(get('#lobby').hidden, true);
  assert.equal(get('#puzzleView').hidden, false);
});

test('rapid navigation shares pending bundles and ignores late failures from abandoned routes', async () => {
  const { navigate, get, location, assets, calls, load } = openPage('#sudoku?seed=A');
  navigate('#jigsaw?seed=B');
  await settle();
  assert.equal(assets.length, 1);
  await load('sudoku', 'sudoku', 'jigsaw');
  assert.deepEqual(calls, ['launch jigsaw B', 'render jigsaw']);
  navigate('#mines');
  navigate('#sudoku');
  assets.at(-1).onerror();
  await settle();
  assert.equal(location.hash, '#sudoku');
  assert.equal(get('#notice').hidden, true);
  assert.deepEqual(calls.slice(2), ['leave jigsaw', 'render sudoku']);
});
