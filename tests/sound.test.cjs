const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const code = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8').split('const dialog =')[0];

function setup(storage = new Map()) {
  const contexts = [];
  class AudioContext {
    currentTime = 10;
    starts = [];
    closed = false;
    constructor() { contexts.push(this); }
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    }
    createOscillator() {
      return {
        frequency: {}, connect: node => node,
        start: time => this.starts.push(time), stop() {}
      };
    }
    close() { this.closed = true; }
  }
  class HTMLElement {
    classList = { toggle: (_, muted) => { this.muted = muted; } };
    setAttribute(key, value) { this[key] = value; }
    matches() { return this.input; }
  }
  const button = new HTMLElement(), icon = new HTMLElement();
  const handlers = {};
  const document = {
    querySelector: selector => selector === '#audio' ? button : icon,
    addEventListener: (name, fn) => { handlers[name] = fn; }
  };
  const localStorage = {
    getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value)
  };
  const tone = vm.runInNewContext(code + '\nrenderSound(); tone;', {
    document, localStorage, HTMLElement, AudioContext, window: { AudioContext }
  });
  const key = options => handlers.keydown({ key: 'm', target: button, preventDefault() {}, ...options });
  return { button, icon, contexts, storage, tone, key };
}

test('mute stops playing and queued notes and persists across reloads', () => {
  const page = setup();
  page.tone(660);
  page.tone(880, .13);
  assert.deepEqual(page.contexts[0].starts, [10, 10.13]);
  page.button.onclick();
  assert.equal(page.contexts[0].closed, true);
  assert.equal(page.icon.href, '#mute');
  page.tone(135);
  assert.equal(page.contexts.length, 1);
  const reload = setup(page.storage);
  assert.equal(reload.button.muted, true);
  reload.tone(520);
  assert.equal(reload.contexts.length, 0);
  reload.key();
  assert.equal(reload.icon.href, '#volume');
  assert.equal(reload.contexts.length, 1);
  assert.equal(setup(page.storage).button.muted, false);
});

test('M ignores editing, composition, repeats and browser shortcuts', () => {
  const page = setup();
  for (const options of [{ repeat: true }, { isComposing: true }, { ctrlKey: true },
    { metaKey: true }, { altKey: true }, { key: 'n' }]) page.key(options);
  page.button.input = true;
  page.key();
  assert.equal(page.storage.size, 0);
  page.button.input = false;
  page.key({ key: 'M' });
  assert.equal(page.button.muted, true);
  assert.equal(page.contexts.length, 0);
});
