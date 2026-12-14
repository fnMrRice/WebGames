const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const coreJs = fs.readFileSync(path.join(ROOT, 'dist/core.js'), 'utf8');
const env = vm.runInNewContext(
  coreJs.split('const prefs =')[0] + '\n({ createCatalog, filterCatalog, paginateCatalog, GAME_CATEGORIES, LOBBY_PAGE_SIZE, locales, parseLaunchQuery, hasLaunchSetup })',
  { Math, URLSearchParams }
);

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

test('URL launch query parser resolves game, category, difficulty, seed and mid-game options', () => {
  const parse = (s, h) => ({ ...env.parseLaunchQuery(s, h) });
  assert.deepEqual(parse('?game=sudoku&mid=1', ''), { game: 'sudoku', mid: 0.5 });
  assert.deepEqual(parse('?g=JIGSAW&difficulty=hard&seed=J-003&progress=60&notes=1', ''), {
    game: 'jigsaw', difficulty: 'hard', seed: 'J-003', mid: 0.6, notes: true,
  });
  assert.deepEqual(parse('', '#sudoku?half=1&d=0'), {
    game: 'sudoku', difficulty: 'easy', mid: 0.5,
  });
  assert.deepEqual(parse('?cat=loops', ''), { category: 'loops' });
  assert.deepEqual(parse('?game=mines&mid=0', ''), { game: 'mines' });
  assert.equal(env.hasLaunchSetup(env.parseLaunchQuery('?game=mines', '')), false);
  assert.equal(env.hasLaunchSetup(env.parseLaunchQuery('?game=sudoku&mid=1', '')), true);
  assert.equal(env.parseLaunchQuery('?game=sudoku&mid=99', '').mid, 0.95);
  assert.equal(env.parseLaunchQuery('?game=sudoku&mid=0.01', '').mid, 0.05);
});
