const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const coreJs = fs.readFileSync(path.join(ROOT, 'dist/test/engines.js'), 'utf8');
const saves = new Map();
const env = vm.runInNewContext(
  coreJs + '\n({ createCatalog, filterCatalog, paginateCatalog, GAME_CATEGORIES, LOBBY_PAGE_SIZE, locales, messages, parseLaunchQuery, hasLaunchSetup, SVG_ICON_SPRITE, SVG_PREVIEWS })',
  {
    Math,
    URLSearchParams,
    document: { createElement: tag => ({ tagName: tag, className: '', innerHTML: '' }) },
    localStorage: { getItem: key => saves.get(key) ?? null },
  }
);

test('Sudoku lobby resumes only generated games', t => {
  t.after(() => saves.clear());
  for (const entry of env.createCatalog().filter(e => ['sudoku', 'jigsaw'].includes(e.id))) {
    const save = JSON.stringify({resumable: true});
    saves.set('mountain.' + entry.id + '.v1', save);
    assert.equal(entry.resumable(), false);
    saves.set('mountain.' + entry.id + '.v2', save);
    assert.equal(entry.resumable(), true);
  }
});

test('the lobby reads only the progress summary before loading a game', t => {
  t.after(() => saves.clear());
  const entries = env.createCatalog();
  const check = (id, key, value, expected) => {
    saves.set('mountain.' + key, JSON.stringify(value));
    assert.equal(entries.find(e => e.id === id).resumable(), expected, id);
  };
  check('mines', 'mines.v1', { game: { open: [], flags: [] } }, false);
  check('mines', 'mines.v1', { resumable: true, game: { open: [], flags: [0] } }, true);
  check('mines', 'mines.v1', { resumable: true, game: { open: [0], flags: [] } }, true);
  check('mines', 'mines.v1', { config: { side: 100 }, resumable: true }, true);
  check('mines', 'mines.v1', { game: { open: 'x', flags: null } }, false);
  check('hexcells', 'hexcells.v1', { game: { revealed: [1, 2] }, resumable: false }, false);
  check('nonogram', 'nonogram.mono.v1', { game: { cells: [-1, 0] }, resumable: false }, false);
  check('nonogram-color', 'nonogram.color.v1', { resumable: true, game: { cells: [0, 2] } }, true);
  check('magnets', 'puzzle.magnets.v1', { resumable: true, marks: [1] }, true);
  for (const id of ['towers', 'unequal', 'unruly']) {
    check(id, 'puzzle.' + id + '.v1', { resumable: false, game: { values: [1], tiles: [1] } }, false);
  }
  check('untangle', 'puzzle.untangle.v1', { points: [{ x: 0.5, y: 0.5 }], resumable: false }, false);
  saves.set('mountain.mines.v1', 'invalid JSON');
  assert.equal(entries.find(e => e.id === 'mines').resumable(), false);
});

test('catalog categories and pagination filter and slice games accurately', () => {
  const entries = env.createCatalog();
  assert.ok(entries.length >= 10);

  // Every entry has unique id, valid category, and 4 locale titles
  const ids = new Set();
  for (const e of entries) {
    assert.equal(ids.has(e.id), false, `duplicate id ${e.id}`);
    ids.add(e.id);
    assert.ok(env.GAME_CATEGORIES.includes(e.category));
    for (const loc of env.locales) {
      assert.ok(typeof e.titles[loc] === 'string' && e.titles[loc].length > 0);
    }
  }

  // Category counts sum to total
  const sum = env.GAME_CATEGORIES
    .filter(c => c !== 'all')
    .reduce((acc, c) => acc + env.filterCatalog(entries, c).length, 0);
  assert.equal(sum, entries.length);

  // Pagination slices and clamps page numbers
  const p1 = env.paginateCatalog(entries, 1, env.LOBBY_PAGE_SIZE);
  assert.equal(p1.page, 1);
  assert.equal(p1.items.length, env.LOBBY_PAGE_SIZE);
  assert.equal(p1.totalPages, Math.ceil(entries.length / env.LOBBY_PAGE_SIZE));

  const pLast = env.paginateCatalog(entries, 999, env.LOBBY_PAGE_SIZE);
  assert.equal(pLast.page, p1.totalPages);
  assert.equal(pLast.items.length, entries.length - env.LOBBY_PAGE_SIZE * (p1.totalPages - 1));

  const pZero = env.paginateCatalog(entries, 0, env.LOBBY_PAGE_SIZE);
  assert.equal(pZero.page, 1);
});

test('Sudoku variants stay together and Cryptarithm appears under Text Deduction', () => {
  const entries = env.createCatalog();
  assert.equal(env.messages['zh-CN'].catNumbers, '数独');
  for (const category of ['all', 'numbers']) {
    const ids = Array.from(env.filterCatalog(entries, category), entry => entry.id);
    assert.deepEqual(ids.slice(0, 3), ['sudoku', 'jigsaw', 'calcudoku']);
  }
  const text = env.filterCatalog(entries, 'deduction');
  assert.ok(text.some(entry => entry.id === 'cryptarithm'));
  for (const entry of text) {
    assert.deepEqual(Array.from(entry.scripts), [
      'dist/games/puzzle-core.js', 'dist/games/deduction-shell.js', 'dist/games/' + entry.id + '.js',
    ]);
    assert.ok(!entry.styles.includes('static/styles/puzzles.css'));
  }
});

test('cube cards open thirteen games with direct links', () => {
  const entries = env.filterCatalog(env.createCatalog(), 'cube');
  assert.equal(env.messages['zh-CN'].catCube, '魔方');
  assert.deepEqual(
    Array.from(entries, e => e.id),
    ['cube', 'mirror', 'pyraminx', 'megaminx', 'sq0', 'sq1', 'sq2', 'ssq', 'gear', 'gearcyl', 'gearball', 'mastermorphix', 'skewb'],
  );
  assert.deepEqual(
    Array.from(entries, e => e.titles['zh-CN']),
    ['魔方', '镜面魔方', '金字塔', '五魔方', 'SQ-0', 'SQ-1', 'SQ-2', '圆心 SQ-1', '齿轮魔方', '齿轮圆柱', '齿轮球', '粽子魔方', '斜转'],
  );
  assert.equal(env.parseLaunchQuery('?cat=cube', '').category, 'cube');
  for (const { id } of entries) {
    assert.deepEqual({ ...env.parseLaunchQuery('', '#' + id + '?fresh=1') }, { game: id, fresh: true });
  }
  assert.deepEqual({ ...env.parseLaunchQuery('', '#cube?mode=arrows&size=5') },
    { game: 'cube', mode: 'arrows', size: 5 });
});

test('each cube card checks its own save including the selected cube order', t => {
  t.after(() => saves.clear());
  const entries = env.filterCatalog(env.createCatalog(), 'cube');
  const resumable = () => Array.from(entries.filter(e => e.resumable()), e => e.id);
  saves.set('mountain.cube.order', JSON.stringify({ n: 5, arrows: true }));
  saves.set('mountain.cube.v2.5.arrows', JSON.stringify({ resumable: true }));
  saves.set('mountain.sq1.v1', JSON.stringify({ resumable: true }));
  saves.set('mountain.skewb.v1', JSON.stringify({ resumable: true }));
  assert.deepEqual(resumable(), ['cube', 'sq1', 'skewb']);
  saves.set('mountain.cube.order', JSON.stringify({ n: 5, arrows: false }));
  saves.set('mountain.sq1.v1', JSON.stringify({ resumable: false }));
  assert.deepEqual(resumable(), ['skewb']);
});

test('cube cards resume only the selected variant, including legacy Square-1 adapter IDs', t => {
  t.after(() => saves.clear());
  const entries = env.filterCatalog(env.createCatalog(), 'cube');
  const resumable = () => Array.from(entries.filter(e => e.resumable()), e => e.id);
  const cubeJs = fs.readFileSync(path.join(ROOT, 'dist/games/cube.js'), 'utf8');
  const { getPuzzle } = vm.runInNewContext(cubeJs + '\nTwisty', { registerBundle() {} });
  for (const [card, setting, size, variant] of [
    ['sq1', 'sq1Layers', 2, 'sq1_2'],
    ['sq1', 'sq1Layers', 4, 'sq1_4'],
    ['sq1', 'sq1Layers', 6, 'sq1_6'],
    ['sq0', 'sq0Layers', 5, 'sq0_5'],
    ['sq2', 'sq2Layers', 2, 'sq2_2'],
    ['ssq', 'ssqLayers', 3, 'ssq_3'],
    ['pyraminx', 'pyraOrder', 4, 'pyra4'],
    ['mastermorphix', 'morphOrder', 5, 'morph5'],
  ]) {
    saves.clear();
    saves.set('mountain.' + getPuzzle(variant).id + '.v1', JSON.stringify({ resumable: true }));
    assert.deepEqual(resumable(), [], variant);
    saves.set('mountain.cube.' + setting, JSON.stringify(size));
    assert.deepEqual(resumable(), [card], variant);
    saves.set('mountain.cube.' + setting, JSON.stringify(String(size)));
    assert.deepEqual(resumable(), [], variant);
  }
});

test('both game tables list each catalog route exactly once', () => {
  const expected = Array.from(env.createCatalog(), entry => entry.id).sort();
  for (const file of ['README.md', 'README.en.md']) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const routes = [...text.matchAll(/^\|[^|]+\| `index\.html#([\w-]+)` \|/gm)].map(match => match[1]);
    assert.deepEqual(routes.sort(), expected, file);
  }
});

test('the browser bundles and the type-checked build cover the same implementation files', async () => {
  const { BUNDLES } = await import('../tools/bundles.mjs');
  const { files } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tsconfig.json'), 'utf8'));
  const outputs = new Set(BUNDLES.map(bundle => bundle.out));
  assert.equal(outputs.size, BUNDLES.length);
  const inputs = BUNDLES.flatMap(({ files, models = [] }) => [...files, ...models]);
  assert.deepEqual(new Set(inputs), new Set(files.filter(f => !f.endsWith('.d.ts'))));
  for (const entry of env.createCatalog()) {
    for (const src of entry.scripts) {
      if (!src.startsWith('dist/vendor/')) assert.ok(outputs.has(src), `missing bundle for ${entry.id}: ${src}`);
    }
  }
});

test('all lazy-loaded bundle scripts and stylesheets exist and core.js is lightweight', () => {
  const entries = env.createCatalog();
  const checkedScripts = new Set();
  const checkedStyles = new Set();

  for (const e of entries) {
    assert.ok(e.scripts.length > 0, `${e.id} must declare scripts`);
    for (const src of e.scripts) {
      if (checkedScripts.has(src)) continue;
      checkedScripts.add(src);
      const abs = path.join(ROOT, src);
      assert.equal(fs.existsSync(abs), true, `missing bundle script ${src}`);
      const code = fs.readFileSync(abs, 'utf8');
      assert.ok(code.length > 100);
      // Verify syntactic validity
      new vm.Script(code, { filename: src });
    }
    for (const href of e.styles) {
      if (checkedStyles.has(href)) continue;
      checkedStyles.add(href);
      assert.equal(fs.existsSync(path.join(ROOT, href)), true, `missing stylesheet ${href}`);
    }
  }

  const coreSize = fs.statSync(path.join(ROOT, 'dist/core.js')).size;
  const fullSize = fs.statSync(path.join(ROOT, 'dist/game.js')).size;
  assert.ok(coreSize < fullSize * 0.2, `expected dist/core.js (${coreSize}) to be <20% of dist/game.js (${fullSize})`);
});

test('URL launch query parser resolves game, category, difficulty, seed and state options', () => {
  const parse = (s, h) => ({ ...env.parseLaunchQuery(s, h) });
  assert.deepEqual(parse('?game=sudoku&seed=S-010&state=YWJj', ''), { game: 'sudoku', seed: 'S-010', state: 'YWJj' });
  assert.deepEqual(parse('?g=JIGSAW&difficulty=hard&seed=J-003&mid=MTIzNA&notes=1', ''), {
    game: 'jigsaw', difficulty: 'hard', seed: 'J-003', state: 'MTIzNA', notes: true,
  });
  assert.deepEqual(parse('', '#sudoku?seed=S-005&progress=ZGVm&d=0'), {
    game: 'sudoku', difficulty: 'easy', seed: 'S-005', state: 'ZGVm',
  });
  assert.deepEqual(parse('?cat=loops', ''), { category: 'loops' });
  assert.deepEqual(parse('', '#?cat=cube'), { category: 'cube' });
  assert.deepEqual(parse('', '#cat=cube'), { category: 'cube' });
  assert.deepEqual(parse('', '#cat/numbers'), { category: 'numbers' });
  assert.equal(env.hasLaunchSetup(env.parseLaunchQuery('?game=mines', '')), false);
  assert.equal(env.hasLaunchSetup(env.parseLaunchQuery('?game=sudoku&seed=S-010&state=YWJj', '')), true);
});

test('all catalog previews and referenced UI icon symbols exist in static/svg', () => {
  const entries = env.createCatalog();
  for (const e of entries) {
    assert.equal(
      fs.existsSync(path.join(ROOT, 'static', 'svg', 'previews', `${e.id}.svg`)),
      true,
      `missing preview svg for ${e.id}`,
    );
    const wrap = e.preview();
    assert.ok(wrap.innerHTML.startsWith('<svg ') && wrap.innerHTML.endsWith('</svg>'), `invalid preview for ${e.id}`);
  }

  const sources = [
    fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'),
    ...fs.readdirSync(path.join(ROOT, 'src'))
      .filter(f => f.endsWith('.ts') && f !== 'svg-assets.ts')
      .map(f => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8')),
  ];
  const referenced = new Set();
  for (const src of sources) {
    for (const m of src.matchAll(/<use\s+href="#([A-Za-z0-9_-]+)"/g)) {
      referenced.add(m[1]);
    }
  }
  assert.ok(referenced.size >= 25);
  for (const id of referenced) {
    assert.equal(
      fs.existsSync(path.join(ROOT, 'static', 'svg', 'icons', `${id}.svg`)),
      true,
      `missing icon svg static/svg/icons/${id}.svg`,
    );
    assert.ok(env.SVG_ICON_SPRITE.includes(`id="${id}"`), `missing symbol #${id} in SVG_ICON_SPRITE`);
  }
});
