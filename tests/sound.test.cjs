const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const code = fs.readFileSync(require.resolve('../dist/test/engines.js'), 'utf8') +
  fs.readFileSync(require.resolve('../dist/test/settings.js'), 'utf8');

function setup(storage = new Map()) {
  const contexts = [];
  const vibrations = [];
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
  const navigator = {
    vibrate: pattern => { vibrations.push(Array.isArray(pattern) ? [...pattern] : pattern); return true; }
  };
  const api = vm.runInNewContext(code + '\nrenderSound(); ({ tone, toggleVibration });', {
    document, localStorage, navigator, HTMLElement, AudioContext, window: { AudioContext }
  });
  const key = options => handlers.keydown({ key: 'm', target: button, preventDefault() {}, ...options });
  return { button, icon, contexts, vibrations, storage, ...api, key };
}

test('sound defaults to muted, plays when enabled, and persists across reloads', () => {
  const page = setup();
  assert.equal(page.button.muted, true);
  assert.equal(page.icon.href, '#mute');
  page.tone(660);
  assert.equal(page.contexts.length, 0);

  page.button.onclick();
  assert.equal(page.button.muted, false);
  assert.equal(page.icon.href, '#volume');
  assert.deepEqual(page.contexts[0].starts, [10]);
  page.tone(880, .13);
  assert.deepEqual(page.contexts[0].starts, [10, 10.13]);

  const reloadOn = setup(page.storage);
  assert.equal(reloadOn.button.muted, false);
  assert.equal(reloadOn.icon.href, '#volume');
  reloadOn.tone(520);
  assert.equal(reloadOn.contexts.length, 1);

  reloadOn.key();
  assert.equal(reloadOn.contexts[0].closed, true);
  assert.equal(reloadOn.button.muted, true);
  assert.equal(reloadOn.icon.href, '#mute');
  assert.equal(setup(page.storage).button.muted, true);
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
  assert.equal(page.button.muted, false);
  assert.equal(page.contexts.length, 1);
});

test('vibration mode works independently of mute and persists across reloads', () => {
  const page = setup();
  page.tone(520);
  assert.deepEqual(page.vibrations, []);

  page.toggleVibration();
  assert.deepEqual(page.vibrations, [18]);
  assert.equal(page.button.muted, true);

  page.tone(520);
  page.tone(185);
  page.tone(840, .13);
  assert.deepEqual(page.vibrations, [18, 16, [45, 45, 65], [24, 40, 24, 40, 56]]);
  assert.equal(page.contexts.length, 0);

  const reload = setup(page.storage);
  reload.tone(310);
  assert.deepEqual(reload.vibrations, [12]);

  reload.toggleVibration();
  assert.deepEqual(reload.vibrations, [12, 0]);
  reload.tone(520);
  assert.deepEqual(reload.vibrations, [12, 0]);
});
