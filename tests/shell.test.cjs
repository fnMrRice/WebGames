const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const core = fs.readFileSync(require.resolve('../dist/core.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
const descendants = element => element.children.flatMap(child => [child, ...descendants(child)]);

// Run the real shell and catalog. Tests control when each lazy resource finishes.
function openPage(route, saves = new Map(), globals = {}) {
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
    classList = { toggle() {}, remove() {}, add() {} };
    appendChild(item) { this.append(item); return item; }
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
  const created = [];
  const document = {
    body: new Element(), documentElement: new Element(), head: { append: el => assets.push(el) },
    createElement: () => new Element(), querySelector: get, querySelectorAll: () => [],
    addEventListener(name, callback) { if (name === 'keydown') keys.push(callback); },
  };
  const context = vm.createContext({
    location, history, document, URL, URLSearchParams, AbortController, navigator: { languages: ['en'] },
    HTMLElement: Element, performance, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    localStorage: { getItem: key => saves.get(key) ?? null, setItem: (key, value) => saves.set(key, value) },
    matchMedia: () => ({ addEventListener() {} }),
    window: { scrollTo() {}, setInterval() { return 1; }, clearInterval() {},
      addEventListener: (name, callback) => { events[name] = callback; } },
    console: { error() {} }, ...globals,
  });
  const { registerBundle, messages, catalog } = vm.runInContext(core + '\n({ registerBundle, messages, catalog: createCatalog() })', context);
  const keyDown = (key, options = {}) => {
    const event = { key, preventDefault() { this.defaultPrevented = true; }, ...options };
    keys.forEach(fn => fn(event));
  };
  async function loadGame(id) {
    const { styles, scripts } = catalog.find(entry => entry.id === id);
    for (const style of styles) assets.find(asset => asset.href === style).onload();
    await settle();
    await loadAssets(...scripts);
  }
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
    registerBundle(bundle, options => {
      created.push(options);
      return ids.map(id => ({
        id, view: catalog.find(entry => entry.id === id).view,
        title: () => id, preview: () => new Element(), resumable: () => false,
        launch: options => { calls.push('launch ' + id + ' ' + options.seed); },
        render: () => calls.push('render ' + id), leave: () => calls.push('leave ' + id),
      }));
    });
    assets.at(-1).onload();
    await settle();
  }
  return { get, location, writes, assets, calls, created, navigate, load, loadAssets, loadGame, keyDown, messages: messages.en };
}

test('a storage warning stays visible when a direct launch cannot save', async () => {
  const saves = new Map();
  saves.set = () => { throw new Error('No storage available'); };
  const page = openPage('#fifteen?seed=FIF42', saves);
  await page.loadGame('fifteen');
  assert.equal(page.get('#puzzleView').hidden, false);
  assert.equal(page.get('#notice').hidden, false);
  assert.equal(page.get('#notice').textContent, page.messages.storage);
});

test('the active equation consumes M before the global mute shortcut', async () => {
  const saves = new Map();
  const page = openPage('#cryptarithm?difficulty=hard&seed=MONEY', saves);
  await page.loadGame('cryptarithm');
  assert.equal(page.get('#cryptarithmView').hidden, false);
  page.keyDown('M');
  page.keyDown('1');
  assert.deepEqual(JSON.parse(saves.get('mountain.puzzle.cryptarithm.v1')).mapping, { M: 1 });
  const sound = () => !!JSON.parse(saves.get('mountain.settings') ?? '{}').sound;
  assert.equal(sound(), false);
  page.navigate('#');
  page.keyDown('M', { isComposing: true });
  assert.equal(sound(), false);
  page.keyDown('M');
  assert.equal(sound(), true);
});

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
    await page.loadGame(id);
    assert.equal(page.get('#puzzleView').hidden, false, id);
    const before = Array.from(saves);
    page.get('#pzHint').click();
    const message = page.get('#puzzleView .pz-message p').textContent;
    assert.ok(message?.length > 35 && /\n/.test(message), id + ' — ' + message);
    assert.doesNotMatch(message, /undefined|NaN|\{[a-z]+\}/, id);
    if (!['tracks', 'mosaic', 'stars', 'dominosa', 'rectangles', 'magnets'].includes(id)) {
      assert.equal(page.get('#pzHintPages').hidden, true, id);
    }
    assert.deepEqual(Array.from(saves), before, id);
  }
});

async function openHints(id, seed = 'AUD0') {
  const saves = new Map();
  const page = openPage('?difficulty=easy&seed=' + seed + '#' + id, saves);
  await page.loadGame(id);
  const nav = page.get('#pzHintPages');
  const action = name => descendants(nav).find(el => el.dataset.action === name);
  const text = () => page.get('#puzzleView .pz-message p').textContent;
  return { ...page, nav, action, text, saves };
}

test('Tracks steps withhold the conclusion, survive pause and only apply on request', async () => {
  const { get, nav, action, keyDown, text, saves } = await openHints('tracks');
  const before = Array.from(saves);
  const edges = () => JSON.parse(saves.get('mountain.puzzle.tracks.v1')).game.edges;
  const original = edges();
  const title = () => get('#puzzleView .pz-message h2').textContent;
  keyDown('h');
  const first = text();
  assert.equal(title(), 'Look at the clues');
  assert.equal(action('back').disabled, true);
  assert.equal(action('apply'), undefined);
  assert.doesNotMatch(first, /Suppose|→ exclude/);
  keyDown('h', { repeat:true });
  assert.equal(text(), first);
  get('#pzHint').click();
  const middle = text();
  assert.match(middle, /Suppose we select R1C1–R1C2/);
  assert.match(middle, /cannot be empty/);
  assert.doesNotMatch(middle, /R1C1–R1C2 → exclude/);
  keyDown(' ');
  assert.equal(nav.hidden, true);
  assert.equal(action('next'), undefined);
  keyDown(' ');
  assert.equal(text(), middle);
  action('next').click();
  const end = text();
  assert.match(end, /impossible[\s\S]+R1C1–R1C2 → exclude/);
  assert.equal(action('next'), undefined);
  keyDown('h');
  assert.equal(text(), end);
  action('back').click();
  assert.equal(text(), middle);
  assert.equal(action('apply'), undefined);
  keyDown('h', { shiftKey:true });
  assert.equal(text(), first);
  keyDown('Escape');
  assert.equal(nav.hidden, true);
  assert.deepEqual(Array.from(saves), before);
  keyDown('h');
  action('next').click();
  action('next').click();
  action('apply').click();
  assert.equal(nav.hidden, true);
  assert.equal(edges()[0], 2);
  keyDown('z');
  assert.deepEqual(edges(), original);
});

test('a short Tracks proof stays inline, while a longer chain can be closed or reset', async () => {
  const quick = await openHints('tracks', 'AUD1');
  quick.keyDown('h');
  assert.equal(quick.nav.hidden, true);
  assert.match(quick.text(), /→ exclude/);
  const chain = await openHints('tracks', 'PLAN');
  chain.keyDown('h');
  assert.equal(chain.nav.hidden, false);
  chain.action('next').click();
  assert.equal(chain.get('#puzzleView .pz-message h2').textContent, 'Narrow the options');
  chain.action('dismiss').click();
  assert.equal(chain.nav.hidden, true);
  chain.keyDown('h');
  chain.keyDown('r');
  assert.equal(chain.nav.hidden, true);
  assert.equal(chain.action('apply'), undefined);
});

test('Fifteen keyboard moves respect pause, update the win overlay and restore undo after reload', async () => {
  const slot = 'mountain.puzzle.fifteen.v1';
  const board = [1, 2, 3, 4, 5, 6, 0, 7, 8];
  const saves = new Map([[slot, JSON.stringify({ seed: 'FIF42', difficulty: 'easy', board })]]);
  async function open() {
    const page = openPage('#fifteen', saves);
    await page.loadGame('fifteen');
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
  assets[0].onload(); // Shared controls
  await retry('onerror'); // Stylesheet
  assets.at(-1).onload();
  await settle();
  assets.at(-1).onload(); // Shared puzzle-core.js
  await settle();
  assets.at(-1).onload(); // Shared puzzles-kit.js
  await settle();
  await retry('onerror'); // Game script
  await retry('onload'); // Script loaded but failed to register its bundle
  await load('loopy', 'loopy');
  assert.deepEqual(writes, ['replaceState', 'replaceState', 'replaceState']);
  assert.deepEqual(assets.map(el => el.src ?? el.href), [
    'static/styles/puzzle-controls.css', 'static/styles/puzzles.css', 'static/styles/puzzles.css', 'dist/games/puzzle-core.js', 'dist/games/puzzles-kit.js',
    'dist/games/loopy.js', 'dist/games/loopy.js', 'dist/games/loopy.js',
  ]);
  assert.equal(get('#notice').hidden, true);
  assert.equal(get('#lobby').hidden, true);
  assert.equal(get('#puzzleView').hidden, false);
});

test('a late bundle registers without constructing a game for an abandoned route', async () => {
  const page = openPage('#sudoku?seed=OLD');
  await settle();
  page.navigate('#');
  await page.load('sudoku', 'sudoku', 'jigsaw');
  assert.deepEqual(page.created, []);
  page.navigate('#jigsaw?seed=NEW');
  await settle();
  assert.deepEqual(page.created.map(x => x.seed), ['NEW']);
});

// Execute exactly the Blob source passed to Worker. Keep delivery under test
// control so late and out-of-order messages can be reproduced deterministically.
function offlineWorkers() {
  const jobs = [], blobs = new Map();
  class LocalURL extends URL {
    static createObjectURL(blob) {
      const id = 'blob:local-' + jobs.length;
      blobs.set(id, blob);
      return id;
    }
    static revokeObjectURL(id) { blobs.delete(id); }
  }
  class Worker {
    constructor(id) {
      assert.ok(blobs.has(id));
      this.source = blobs.get(id).text();
      jobs.push(this);
    }
    terminate() { this.terminated = true; }
    postMessage(data) { this.data = structuredClone(data); }
    async complete() {
      const self = { postMessage: data => this.onmessage({ data: structuredClone(data) }) };
      vm.runInNewContext(await this.source, { self });
      self.onmessage({ data: this.data });
      await settle();
    }
  }
  return { jobs, blobs, globals: { URL: LocalURL, Worker, Blob } };
}

test('offline generation installs one board and cancels superseded requests', async () => {
  for (const id of ['filling', 'islands', 'tracks']) {
    const { jobs, blobs, globals } = offlineWorkers();
    const saves = new Map(), slot = 'mountain.puzzle.' + id + '.v1';
    const page = openPage('file:///WebGames/index.html#' + id + '?seed=OLD', saves, globals);
    await page.loadGame(id);
    assert.equal(jobs.length, 1);
    assert.equal(saves.has(slot), false);
    page.navigate('#' + id + '?seed=NEW');
    await settle();
    assert.equal(jobs[0].terminated, true);
    assert.equal(jobs[1].data.seed, 'NEW');
    await jobs[1].complete();
    assert.equal(page.get('#puzzleView').hidden, false);
    assert.equal(jobs[1].terminated, true);
    const saved = () => JSON.parse(saves.get(slot));
    assert.equal((saved().game ?? saved()).seed, 'NEW');
    await jobs[0].complete();
    assert.equal((saved().game ?? saved()).seed, 'NEW');
    page.navigate('#' + id + '?seed=AGAIN');
    await settle();
    await jobs[2].complete();
    assert.equal((saved().game ?? saved()).seed, 'AGAIN');
    page.get('#pzNew').click();
    assert.equal(page.get('#puzzleView').inert, true);
    jobs[3].onerror({ message: 'failed generation' });
    await settle();
    assert.equal(page.get('#puzzleView').inert, false);
    assert.equal((saved().game ?? saved()).seed, 'AGAIN');
    page.get('#pzNew').click();
    page.navigate('#');
    assert.equal(jobs[4].terminated, true);
    await jobs[4].complete();
    assert.equal((saved().game ?? saved()).seed, 'AGAIN');
    assert.equal(blobs.size, 0);
  }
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

test('crossing the final extra square with X records a gallery win', async () => {
  const saves = new Map();
  const page = openPage('#nonogram', saves);
  page.get('#nonoBoard').getBoundingClientRect = () => ({ width: 0, height: 0 });
  await page.loadAssets('static/styles/nonogram.css', 'dist/games/nonogram.js');
  const key = key => page.get('#nonoCanvas').onkeydown({ key, preventDefault() {} });
  key('Enter');
  for (const row of ['.#.#.', '#####', '#####', '.###.', '..#..']) {
    for (const cell of row) {
      if (cell === '#') key('Enter');
      key('ArrowRight');
    }
    key('ArrowDown');
  }
  assert.equal(saves.has('mountain.nonogram.solved.v1'), false);
  key('X');
  assert.deepEqual(JSON.parse(saves.get('mountain.nonogram.solved.v1')), ['mono-5-heart']);
  assert.equal(JSON.parse(saves.get('mountain.nonogram.mono.v1')).resumable, false);
});
