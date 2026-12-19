const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const read = file => fs.readFileSync(require.resolve('../dist/' + file), 'utf8');

// Keep the actual geometry, camera, raycasting and matrices, with a counted
// render sink so these checks run without a GPU or a browser in CI.
function setup() {
  const three = vm.runInNewContext(read('vendor/three.min.js') + '\nTHREE', { console });
  const frames = new Map();
  const stats = { draws: 0, sizes: 0, moves: [], frames };
  let key = 0;
  class WebGLRenderer {
    setDrawingBufferSize() { stats.sizes++; }
    render(scene, camera) {
      stats.draws++;
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      stats.meshes = [];
      stats.camera = camera;
      scene.traverseVisible(obj => { if (obj.isMesh) stats.meshes.push(obj); });
    }
  }
  const { Rubik, Twisty } = vm.runInNewContext(read('games/cube.js') + '\n({ Rubik, Twisty })', {
    registerBundle() {}, THREE: { ...three, WebGLRenderer }, devicePixelRatio: 1.5,
    ResizeObserver: class { constructor(fn) { stats.resize = fn; } observe() {} },
    requestAnimationFrame(fn) { frames.set(++key, fn); return key; },
    cancelAnimationFrame(id) { frames.delete(id); },
  });
  const canvas = {
    clientWidth: 500, clientHeight: 500, getContext() { return {}; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 500 }),
    setPointerCapture() {}, addEventListener() {},
  };
  function swipe(x, y) {
    canvas.onpointerdown({ pointerId: 1, button: 0, clientX: x, clientY: y });
    canvas.onpointermove({ pointerId: 1, clientX: x + 22, clientY: y });
    canvas.onlostpointercapture({ pointerId: 1 });
  }
  function checkEvents() {
    const start = stats.draws;
    stats.resize();
    assert.equal(stats.sizes, 1);
    for (let i = 0; i < 20; i++) canvas.onwheel({ preventDefault() {}, deltaY: 2 });
    assert.equal(frames.size, 1);
    assert.equal(stats.draws, start);
    frames.values().next().value();
    assert.equal(stats.draws, start + 1);
  }
  return { Rubik, Twisty, canvas, three, stats, swipe, checkEvents };
}

test('cube view coalesces camera changes and picks the correct tile even at order 17', () => {
  const { Rubik, canvas, three, stats, swipe, checkEvents } = setup();
  const view = Rubik.createView(canvas, move => stats.moves.push(move));
  for (const n of [3, 4, 17]) {
    view.show(Rubik.solved(n, true));
    const r = (n - 1) / 2;
    for (const y of [-r, r]) {
      const v = new three.Vector3(r, y, r + .4975).project(stats.camera);
      swipe((v.x + 1) * 250, (1 - v.y) * 250);
      const move = stats.moves.pop();
      assert.ok(move);
      const { axis, layers } = Rubik.moveAxis(move, n);
      assert.equal(axis, 1);
      assert.equal(layers[0], y);
    }
  }
  checkEvents();
});

test('packed layers keep all stickers, colors and arrows on turn, cancel, and commit', () => {
  const { Rubik, canvas, stats } = setup();
  const view = Rubik.createView(canvas, () => {});
  function snapshot() {
    // Compare instance contents independently of the temporary pivot order.
    const rows = [];
    for (const mesh of stats.meshes) {
      for (let i = 0; i < mesh.count; i++) {
        const matrix = mesh.instanceMatrix.array.subarray(16 * i, 16 * i + 16);
        const color = mesh.instanceColor?.array.subarray(3 * i, 3 * i + 3);
        rows.push(matrix.join(',') + '|' + (color?.join(',') ?? 'body'));
      }
    }
    return rows.sort();
  }
  let state = Rubik.solved(6, true);
  view.show(state);
  for (const move of Rubik.parse("R 2F' M U2 3Rw x y z D B Lw", 6).moves) {
    const original = snapshot();
    view.animate(move, 0);
    assert.deepEqual(snapshot(), original);
    view.animate(move, .6);
    view.show(state);
    assert.deepEqual(snapshot(), original);
    view.animate(move, .9);
    state = Rubik.applyMove(state, move);
    view.show(state);
    const committed = snapshot();
    view.show(Rubik.solved(2));
    view.show(state);
    assert.deepEqual(snapshot(), committed);
  }
});

test('a single inner slice does not repack the entire 17x17 arrow cube', () => {
  const { Rubik, canvas, stats } = setup();
  const view = Rubik.createView(canvas, () => {});
  const state = Rubik.solved(17, true);
  view.show(state);
  const move = Rubik.parse('2F', 17).moves[0];
  let writes = 0;
  for (const mesh of stats.meshes) {
    const write = mesh.setMatrixAt.bind(mesh);
    mesh.setMatrixAt = (...args) => { writes++; write(...args); };
  }
  view.animate(move, .1);
  const initialWrites = writes;
  view.animate(move, .7);
  assert.equal(writes, initialWrites);
  view.show(Rubik.applyMove(state, move));
  assert.ok(writes > 0 && writes < 1000, 'matrix writes: ' + writes);
});

test('twisty view batches plastic and stickers, picks a piece and computes animation once per turn', () => {
  const { Twisty, canvas, stats, swipe, checkEvents } = setup();
  const view = Twisty.createTwistyView(canvas, move => stats.moves.push(move));
  let animations = 0, poses = 0;
  const gear = Twisty.getPuzzle('gearball');
  view.show({
    ...gear,
    poses(state) { poses++; return gear.poses(state); },
    animFor(state, move) { animations++; return gear.animFor(state, move); },
  }, gear.solved());
  assert.equal(stats.draws, 1);
  assert.equal(stats.meshes.length, 2);
  assert.ok(stats.meshes.every(m => m.isBatchedMesh));
  const turn = gear.parse('R').moves[0];
  for (let i = 0; i <= 12; i++) view.animate(turn, i / 12);
  assert.equal(animations, 1);
  assert.equal(poses, 1);
  for (const id of ['sq1', 'megaminx', 'pyraminx', 'mirror']) {
    const p = Twisty.getPuzzle(id);
    view.show(p, p.solved());
    assert.ok(stats.meshes.length <= 2);
  }
  swipe(250, 250);
  assert.equal(stats.moves.length, 1);
  checkEvents();
});
