const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../dist/games/cube.js'), 'utf8');

// Keep the controller, notation parser and move history real. Stub rendering and solver timing.
function openCube({ puzzle = 'cube', adapter = puzzle, start = 'R U F2 D B', solution = "B' D' F2 U' R'", stages = [], speed = 3 } = {}) {
  class Element {
    children = [];
    selectedOptions = [];
    dataset = {};
    style = { setProperty() {} };
    append(...items) { this.children.push(...items); }
    replaceChildren(...items) { this.children = items; }
    querySelector(key) { return get(key); }
    querySelectorAll() { return this.children; }
    setAttribute(key, value) { this[key] = value; }
    click() { if (!this.disabled) this.onclick(); }
    addEventListener() {}
    focus() {}
    select() {}
    setSelectionRange() {}
  }
  const elements = new Map();
  function get(selector) {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  }
  get('#cubeCommand').maxLength = 4000;
  const requests = [];
  class Worker {
    postMessage({ id, warmup }) {
      requests.push(warmup ?? 'solve');
      if (warmup) return;
      this.onmessage({ data: { id, ok: true, solution, stages } });
    }
  }
  let time = 0, pending;
  const animations = [];
  function tick(ms) {
    const frame = pending;
    assert.ok(frame, 'expected an animation frame');
    pending = undefined;
    time += ms;
    frame(time);
  }
  const game = vm.runInNewContext(source + '\nRubik.createView = Twisty.createTwistyView = view; Rubik.games()[0]', {
    get, button: id => get('#' + id), Option: Element, dialog: new Element(),
    modal() {}, closeModal() {}, content: get('#content'),
    document: { hidden: true, createElement: () => new Element(), addEventListener() {} },
    window: { addEventListener() {} }, performance: { now: () => time }, clearInterval,
    requestAnimationFrame(fn) { pending = fn; return 1; },
    cancelAnimationFrame() { pending = undefined; },
    language: 'en', activeLocale: () => 'en', t: {}, cubeTitles: { [puzzle]: { en: puzzle } },
    cubeEntries: [{ id: puzzle }], cubeOrder: () => ({ n: 3, arrows: false }),
    view: () => ({ lock() {}, show() {}, animate(move) { animations.push(move.base); } }),
    cubePuzzleId: () => adapter, hasCubeVariants: id => id === 'sq1',
    cubeVariants: { sq1: { ids: ['sq2', 'sq1', 'sq4', 'sq1_5', 'sq1_6'] } },
    cubeSlot: () => 'cube', read: key => key === 'cube.speed' ? speed : undefined, save() {}, isObject: () => false,
    registerBundle() {}, label() {}, displayTime() {}, roundControls() {}, tone() {},
    Worker, Blob, URL, loadScript() {}, cubeWorkerMain() {},
  });
  game.launch({ start });
  game.render();
  const submit = () => get('#cubeForm').onsubmit({ preventDefault() {} });
  async function solve() {
    get('#cubeSolve').click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(get('#cubeError').textContent, '');
  }
  function book() {
    get('#cubeBook').click();
    return get('#content').children[0].children.filter(el => el.className === 'cube-formula-card')
      .map(({ children: [head, code] }) => {
        const [fill, run] = head.children[1].children;
        return { alg: code.textContent, fill, run };
      });
  }
  return { get, input: get('#cubeCommand'), submit, solve, book, tick, animations, requests };
}

test('cube: focus warms only the selected search and an immediate click takes priority', async () => {
  const { get, solve, requests } = openCube();
  const button = get('#cubeSolve');
  button.onpointerenter();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(requests, ['engine']);
  get('#cubeMethod').value = 'fast';
  get('#cubeMethod').onchange();
  button.onfocus();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(requests, ['engine', '333']);
  button.onpointerenter();
  await solve();
  assert.deepEqual(requests, ['engine', '333', 'solve']);

  const sq = openCube({ puzzle: 'sq1', start: '(2,0)' });
  sq.get('#cubeMethod').value = 'fast';
  sq.get('#cubeMethod').onchange();
  sq.get('#cubeSolve').onfocus();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sq.requests, ['sq1']);
});

test('cube: continuous animation commits once per turn and can pause between solution steps', async () => {
  const { get, solve, tick, animations } = openCube({ speed: 2 });
  await solve();
  get('#cubePlay').click();
  tick(60);
  tick(55);
  assert.equal(get('#cubeCount').textContent, '1');
  tick(10);
  assert.deepEqual(animations, ['B', 'D']);
  get('#cubePlay').click();
  tick(105);
  assert.equal(get('#cubeCount').textContent, '2');
  assert.equal(get('#cubeStep').disabled, false);
  get('#cubeFinish').click();
  assert.equal(get('#cubeHistory').textContent, "B' D' F2 U' R'");
  assert.equal(get('#cubeStep').disabled, true);
});

test('cube: running a formula updates the move list while controls stay locked', () => {
  const { get, input, submit, tick } = openCube({ speed: 2 });
  input.value = 'F2 D L';
  submit();
  tick(115);
  assert.equal(get('#cubeCount').textContent, '0');
  tick(42);
  assert.equal(get('#cubeHistory').textContent, 'F2');
  assert.equal(get('#cubeRun').disabled, true);
  tick(115);
  tick(115);
  assert.equal(get('#cubeHistory').textContent, 'F2 D L');
  assert.equal(get('#cubeRun').disabled, false);
});

test('cube: a quick formula fills the command, then runs and undoes one turn at a time', () => {
  const { get, input, submit } = openCube({ start: '' });
  get('#cubeQuick').children[0].click();
  assert.equal(input.value, "R U R' U'");
  assert.equal(get('#cubeCount').textContent, '0');
  submit();
  assert.equal(get('#cubeHistory').textContent, "R U R' U'");
  get('#cubeUndo').click();
  assert.equal(get('#cubeHistory').textContent, "R U R'");
});

test('cube: the book follows size and arrow mode and uses the same moves as quick fill', () => {
  const { get, input, book } = openCube({ start: '' });
  const has = alg => book().some(item => item.alg === alg);
  const twist = "(R L U2 R' L' U)2";
  assert.equal(has(twist), false);
  get('#cubeArrows').click();
  assert.ok(has(twist));
  const order = get('#cubeOrder');
  order.value = '4';
  order.onchange();
  assert.ok(has('2R2 U2 2R2 Uw2 2R2 Uw2 U2'));
  order.value = '5';
  order.onchange();
  assert.ok(!has('2R2 U2 2R2 Uw2 2R2 Uw2 U2'));
  const cards = book();
  for (const button of get('#cubeQuick').children) {
    button.click();
    assert.ok(cards.some(item => item.alg === input.value && !item.run.disabled));
  }
});

test('cube: SQ-0 uses quarter turns and SQ-1 allows filling a blocked formula without running it', () => {
  const sq0 = openCube({ puzzle: 'sq0', adapter: 'sq0_3', start: '' });
  const flip = sq0.book().find(item => item.alg === '/ (2,0) / (2,0) / (2,0)');
  flip.run.click();
  assert.equal(sq0.get('#cubeCount').textContent, '6');
  const sq1 = openCube({ puzzle: 'sq1', start: '(2,0)' });
  const blocked = sq1.book().find(item => item.alg === '/ (6,0) / (6,0) / (6,0)');
  assert.equal(blocked.run.disabled, true);
  blocked.fill.click();
  assert.equal(sq1.input.value, blocked.alg);
  assert.equal(sq1.get('#cubeCount').textContent, '0');
});

test('cube: fill uses the remaining turns in this stage and execution stops at the next stage', async () => {
  const { get, input, submit, solve } = openCube({ stages: [
    { start: 0, count: 3, phase: 'cross', formula: 'crossAlg' },
    { start: 3, count: 2, phase: 'f2lCorners', formula: 'sexyMove' },
  ] });
  await solve();
  const fill = get('#cubeFillSolution');
  fill.click();
  assert.equal(get('#cubeForm').hidden, false);
  assert.equal(input.value, "B' D' F2");
  assert.equal(get('#cubeCount').textContent, '0');
  get('#cubeStep').click();
  fill.click();
  assert.equal(input.value, "D' F2");
  submit();
  assert.equal(get('#cubeHistory').textContent, "B' D' F2");
  assert.equal(get('#cubeSolution').hidden, false);
  fill.click();
  assert.equal(input.value, "U' R'");
  submit();
  assert.equal(get('#cubeHistory').textContent, "B' D' F2 U' R'");
  assert.equal(get('#cubeStep').disabled, true);
});

test('cube: only a valid edit replaces the remaining unstaged solution', async () => {
  const { get, input, submit, solve } = openCube();
  await solve();
  get('#cubeStep').click();
  get('#cubeFillSolution').click();
  assert.equal(input.value, "D' F2 U' R'");
  input.value = 'F Q';
  input.oninput();
  submit();
  assert.match(get('#cubeError').textContent, /Q/);
  assert.equal(get('#cubeHistory').textContent, "B'");
  get('#cubeFillSolution').click();
  assert.equal(get('#cubeError').textContent, '');
  assert.equal(input.value, "D' F2 U' R'");
  input.value = 'F U';
  input.oninput();
  submit();
  assert.equal(get('#cubeHistory').textContent, "B' F U");
  assert.equal(get('#cubeSolution').hidden, true);
});

test('cube: a blocked edit in an SQ-1 formula leaves the stage and board intact', async () => {
  const solution = '(1,0) / (-3,0) / (-1,0)';
  const { get, input, submit, solve } = openCube({
    puzzle: 'sq1', start: '(1,0) / (3,0) / (-1,0)', solution,
    stages: [{ start: 0, count: 5, phase: 'sqCorners', formula: 'sqCornerAlg' }],
  });
  await solve();
  get('#cubeFillSolution').click();
  assert.equal(input.value, solution);
  input.value = '(2,0) /';
  input.oninput();
  submit();
  assert.ok(get('#cubeError').textContent);
  assert.equal(get('#cubeCount').textContent, '0');
  get('#cubeFillSolution').click();
  assert.equal(input.value, solution);
  submit();
  assert.equal(get('#cubeHistory').textContent, solution);
});

test('cube: long formulas resume at token boundaries across both input and parser limits', async () => {
  const chunks = ['2Rw2 '.repeat(800).trim(), 'U '.repeat(1000).trim(), "R'"];
  const { get, input, submit, solve } = openCube({ start: 'R', solution: chunks.join(' ') });
  await solve();
  for (const chunk of chunks) {
    get('#cubeFillSolution').click();
    assert.equal(input.value, chunk);
    submit();
  }
  assert.equal(get('#cubeCount').textContent, '1801');
  assert.equal(get('#cubeStep').disabled, true);
});
