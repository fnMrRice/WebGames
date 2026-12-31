const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../dist/games/cube.js'), 'utf8');

// Keep the controller, notation parser and move history real. Stub rendering and solver timing.
function openCube({ puzzle = 'cube', adapter = puzzle, start = 'R U F2 D B', solution = "B' D' F2 U' R'",
  stages = [], speed = 3, saved, n = 3, arrows = false, manual = false } = {}) {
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
    click() { if (!this.disabled) return this.onclick(); }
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
  const requests = [], messages = [], workers = [], events = {};
  class Worker {
    constructor() { workers.push(this); }
    terminate() { this.terminated = true; }
    postMessage(message) {
      messages.push(message);
      const { id, warmup } = message;
      requests.push(warmup ?? 'solve');
      if (warmup || manual) return;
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
    window: { addEventListener(name, fn) { events[name] = fn; } }, performance: { now: () => time }, clearInterval,
    requestAnimationFrame(fn) { pending = fn; return 1; },
    cancelAnimationFrame() { pending = undefined; },
    language: 'en', activeLocale: () => 'en', t: {}, cubeTitles: { [puzzle]: { en: puzzle } },
    cubeEntries: [{ id: puzzle }], cubeOrder: () => ({ n, arrows }),
    view: () => ({ lock() {}, show() {}, animate(move) { animations.push(move.base); } }),
    cubePuzzleId: () => adapter, hasCubeVariants: id => id === 'sq1',
    cubeVariants: { sq1: { ids: ['sq2', 'sq1', 'sq4', 'sq1_5', 'sq1_6'] } },
    cubeSlot: () => 'cube', read: key => key === 'cube.speed' ? speed : key === 'cube' ? saved : null,
    save(key, value) { if (key === 'cube') saved = JSON.parse(JSON.stringify(value)); },
    isObject: value => value !== null && typeof value === 'object',
    registerBundle() {}, label() {}, displayTime() {}, roundControls() {}, tone() {},
    Worker, Blob, URL, MessageChannel, loadScript() {}, cubeWorkerMain() {},
  });
  if (saved === undefined) game.launch({ start });
  game.render();
  const submit = () => get('#cubeForm').onsubmit({ preventDefault() {} });
  async function solve() {
    await get('#cubeSolve').click();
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
  return { game, get, input: get('#cubeCommand'), submit, solve, book, tick, animations, requests, messages, workers, events,
    saved: () => saved };
}

test('cube: long games resume on both sides of 100,000 moves with bounded undo and independent reset', () => {
  let ui = openCube({ start: 'F' });
  ui.input.value = '(R U F D L B R U F D)99';
  for (let i = 0; i < 101; i++) ui.submit();
  ui.input.value = 'R U F D L B R U F';
  ui.submit();
  for (const count of [99999, 100000, 100001]) {
    const saved = ui.saved();
    assert.equal(saved.moveCount, count);
    assert.equal(saved.resumable, true);
    assert.equal(saved.history.split(' ').length, 1000);
    ui = openCube({ saved });
    assert.equal(ui.get('#cubeCount').textContent, String(count));
    ui.get('#cubeUndo').click();
    assert.equal(ui.saved().moveCount, count - 1);
    ui.input.value = saved.history.split(' ').at(-1);
    ui.submit();
    assert.equal(ui.saved().current, saved.current);
    ui.input.value = 'R';
    ui.submit();
  }
  ui.get('#cubeReset').click();
  assert.equal(ui.saved().moveCount, 0);
  assert.equal(ui.saved().current, ui.saved().initial);
});

test('cube: a high-order direct solve preserves its count, disables truncated reverse search and resumes', async () => {
  const mode = { n: 17, arrows: true };
  const ui = openCube({ ...mode, start: 'R', solution: 'U '.repeat(10000) + "R'" });
  await ui.solve();
  ui.get('#cubeFinish').click();
  assert.equal(ui.saved().resumable, false);
  ui.input.value = 'R';
  ui.submit();
  const resumed = openCube({ ...mode, saved: ui.saved(), solution: "R'" });
  assert.equal(resumed.get('#cubeCount').textContent, '10002');
  resumed.get('#cubeMethod').value = 'fast';
  resumed.get('#cubeMethod').onchange();
  await resumed.solve();
  assert.equal(resumed.messages.at(-1).history, '');
});

test('cube: Square-1 keeps a legal undo across the bounded history cutoff', () => {
  const ui = openCube({ puzzle: 'sq1', start: '(1,0)' });
  ui.input.value = '/ '.repeat(1000);
  ui.submit();
  ui.input.value = '(1,0)';
  ui.submit();
  const resumed = openCube({ puzzle: 'sq1', saved: ui.saved() });
  assert.equal(resumed.get('#cubeCount').textContent, '1001');
  resumed.get('#cubeUndo').click();
  assert.equal(resumed.saved().current, ui.saved().initial);
});

test('cube: a failed restore protects the slot through turns and exit until an explicit new game', () => {
  for (const saved of [false, { ...openCube().saved(), current: 'bad' }]) {
    const ui = openCube({ saved });
    assert.match(ui.get('#cubeMessage small').textContent, /kept/);
    ui.input.value = 'R';
    ui.submit();
    ui.get('#cubeReset').click();
    ui.game.leave();
    assert.equal(ui.saved(), saved);
    ui.game.launch({ start: 'U' });
    assert.equal(ui.saved().algorithm, 'U');
  }
});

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

test('cube: cancelling busy searches releases the worker, ignores old events and keeps idle tables', async () => {
  const { game, get, workers, messages, events } = openCube({ start: 'R', manual: true });
  const search = () => get('#cubeSolve').click();
  const flush = () => new Promise(resolve => setImmediate(resolve));
  const first = search();
  await flush();
  get('#cubeClose').click();
  await first;
  assert.equal(workers[0].terminated, true);
  const second = search();
  await flush();
  assert.equal(workers.length, 2);
  workers[0].onerror({ message: 'old worker' });
  workers[0].onmessage({ data: { id: messages[0].id, ok: false } });
  const response = { id: messages[1].id, ok: true, solution: "R'" };
  workers[1].onmessage({ data: response });
  await second;
  assert.equal(get('#cubeError').textContent, '');
  get('#cubeClose').click();
  assert.equal(workers[1].terminated, undefined);
  const third = search();
  await flush();
  assert.equal(workers.length, 2);
  events.pagehide();
  await third;
  assert.equal(workers[1].terminated, true);
  const fourth = search();
  await flush();
  game.leave();
  await fourth;
  assert.equal(workers[2].terminated, true);
});

test('cube: a failed worker reports its error and the next attempt starts a fresh worker', async () => {
  const { get, workers, messages } = openCube({ start: 'R', manual: true });
  const first = get('#cubeSolve').click();
  await new Promise(resolve => setImmediate(resolve));
  workers[0].onerror({ message: 'worker stopped' });
  await first;
  assert.match(get('#cubeError').textContent, /worker stopped/);
  assert.equal(workers[0].terminated, true);
  const retry = get('#cubeSolve').click();
  await new Promise(resolve => setImmediate(resolve));
  workers[1].onmessage({ data: { id: messages[1].id, ok: true, solution: "R'" } });
  await retry;
  assert.equal(get('#cubeError').textContent, '');
  assert.equal(get('#cubeStep').disabled, false);
});

test('cube: cancelling batched verification discards the result without losing the idle worker', async () => {
  const { get, workers, saved } = openCube({ start: 'R', solution: 'U '.repeat(10000) + "R'" });
  const search = get('#cubeSolve').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(workers.length, 1);
  assert.equal(saved().assisted, false);
  get('#cubeClose').click();
  await search;
  assert.equal(workers[0].terminated, undefined);
  assert.equal(saved().assisted, false);
  assert.equal(get('#cubeSolution').hidden, true);
});

test('cube: an invalid reverse answer retries from the position once and reports an invalid replay', async () => {
  const { get, messages, workers } = openCube({ n: 4, start: 'R', manual: true });
  get('#cubeMethod').value = 'fast';
  get('#cubeMethod').onchange();
  const search = get('#cubeSolve').click();
  for (let i = 0; i < 2; i++) {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(!!messages[i].history, i === 0);
    workers[0].onmessage({ data: { id: messages[i].id, ok: true, solution: 'F', reversed: true } });
  }
  await search;
  assert.ok(get('#cubeError').textContent);
  assert.equal(messages.length, 2);
  assert.equal(get('#cubeCount').textContent, '0');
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

test('cube: overflowing Square pairs leave the board and saved game intact', () => {
  for (const [puzzle, adapter] of [['sq0', 'sq0_3'], ['ssq', 'ssq_3']]) {
    const ui = openCube({ puzzle, adapter, start: '(1,0)' });
    const saved = ui.saved();
    ui.input.value = '(1,0) (' + '9'.repeat(309) + ',0)';
    ui.submit();
    assert.ok(ui.get('#cubeError').textContent);
    assert.equal(ui.get('#cubeCount').textContent, '0');
    assert.equal(ui.saved(), saved);
  }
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
