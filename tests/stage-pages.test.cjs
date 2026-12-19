const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const script = path.resolve(__dirname, '../tools/stage-pages.mjs');

async function fixture(t) {
  const { BUNDLES } = await import('../tools/bundles.mjs');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'webgames-stage-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = name => path.join(root, name);
  const read = name => fs.readFileSync(file(name), 'utf8');
  function write(name, data) {
    fs.mkdirSync(path.dirname(file(name)), { recursive: true });
    fs.writeFileSync(file(name), data);
  }
  function run(out, version = 'v1') {
    const result = spawnSync(process.execPath, [script, ...(out ? [out] : [])], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, APP_VERSION: version, GITHUB_SHA: 'abcdef012345' },
    });
    if (result.error) throw result.error;
    return result;
  }
  write('package.json', '{"version":"1.0.0"}');
  write('index.html', `<head>
    <link rel="stylesheet" href="static/styles/style.css?v=old">
    <script src="dist/core.js" defer></script>
    <script src="https://example.org/remote.js"></script>
  </head>`);
  const assets = [
    'LICENSE', 'third_party/tnoodle-rs/LICENSE',
    ...BUNDLES.map(bundle => bundle.out),
    'dist/vendor/three.min.js', 'dist/vendor/cube-solver.js',
    'static/styles/style.css', 'static/styles/puzzles.css',
  ];
  for (const asset of assets) write(asset, asset);
  return { file, read, write, run, assets };
}

test('Pages and release builds stamp local URLs and ship only current runtime assets', async t => {
  const { file, read, write, run, assets } = await fixture(t);
  write('dist/games/stale.js', 'obsolete');
  write('dist/game.js', 'full bundle');
  for (const out of [undefined, 'release-dist']) {
    const dir = out ?? 'pages-dist';
    const result = run(out, 'v1 & 2');
    assert.equal(result.status, 0, result.stderr);
    const html = read(dir + '/index.html');
    assert.ok(html.includes('content="v1 &amp; 2"'));
    assert.ok(html.includes('href="static/styles/style.css?v=v1%20%26%202"'));
    assert.ok(html.includes('src="dist/core.js?v=v1%20%26%202"'));
    assert.ok(html.includes('src="https://example.org/remote.js"'));
    const info = JSON.parse(read(dir + '/version.json'));
    assert.equal(info.version, 'v1 & 2');
    assert.equal(info.commit, 'abcdef0');
    for (const asset of assets) assert.equal(read(dir + '/' + asset), asset);
    assert.ok(!fs.existsSync(file(dir + '/dist/games/stale.js')));
    assert.ok(!fs.existsSync(file(dir + '/dist/game.js')));
  }
});

test('a custom empty directory can be reused and a failed build preserves its contents', async t => {
  const { file, read, write, run } = await fixture(t);
  fs.mkdirSync(file('custom'));
  for (const version of ['v1', 'v2']) {
    const result = run('custom', version);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(read('custom/version.json')).version, version);
  }
  for (const missing of ['dist/vendor/cube-solver.js', 'dist/games/cube-worker.js']) {
    fs.unlinkSync(file(missing));
    const failed = run('custom', 'v3');
    assert.notEqual(failed.status, 0);
    assert.ok(failed.stderr.includes(path.basename(missing)));
    assert.equal(JSON.parse(read('custom/version.json')).version, 'v2');
    assert.equal(read('custom/' + missing), missing);
    assert.ok(!fs.readdirSync(file('.')).some(name => name.startsWith('custom.tmp-')));
    write(missing, missing);
  }
});

test('staging rejects unrelated directories, unknown files and out-of-tree asset paths', async t => {
  const { read, write, run } = await fixture(t);
  const ok = run();
  assert.equal(ok.status, 0, ok.stderr);
  write('pages-dist/dist/games/notes.txt', 'keep');
  for (const dir of ['.', 'dist', 'pages-dist']) {
    const result = run(dir);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Refusing to replace/);
    assert.equal(read('pages-dist/dist/games/notes.txt'), 'keep');
    assert.equal(read('dist/core.js'), 'dist/core.js');
  }
  write('index.html', '<head><script src="../outside.js"></script></head>');
  const invalid = run('release-dist');
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /project-relative asset path/);
});
