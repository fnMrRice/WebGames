const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const code = fs.readFileSync(require.resolve('../dist/game.js'), 'utf8').split('const prefs =')[0];

function loadTheme() {
  const props = new Map();
  const body = {
    dataset: {},
    style: { setProperty: (k, v) => props.set(k, v) },
  };
  const document = {
    body,
    documentElement: { style: {} },
  };
  const api = vm.runInNewContext(
    code + '\n({ paletteIds, defaultCustomColors, parseThemePrefs, resolveThemeMode, paletteTokens, customTokens, contrastRatio, applyTheme });',
    { document }
  );
  return { ...api, body, document, props };
}

test('migrates legacy landscape themes and falls back cleanly', () => {
  const { parseThemePrefs, defaultCustomColors } = loadTheme();
  const baseCustom = { ...defaultCustomColors };
  const plain = value => {
    const parsed = parseThemePrefs(value);
    return { mode: parsed.mode, light: parsed.light, dark: parsed.dark, custom: { ...parsed.custom } };
  };
  assert.deepEqual(plain(null), { mode: 'auto', light: 'sage', dark: 'ocean', custom: baseCustom });
  assert.deepEqual(plain({ theme: 'coast' }), { mode: 'auto', light: 'ocean', dark: 'ocean', custom: baseCustom });
  assert.deepEqual(plain({ theme: 'dusk' }), { mode: 'auto', light: 'rose', dark: 'rose', custom: baseCustom });
  assert.deepEqual(plain({ theme: 'night' }), { mode: 'dark', light: 'sage', dark: 'ocean', custom: baseCustom });
  assert.deepEqual(plain({ mode: 'light', light: '#3B82F6', dark: 'bad' }), {
    mode: 'light', light: '#3b82f6', dark: 'ocean', custom: baseCustom,
  });
  assert.deepEqual(plain({ mode: 'custom', custom: { bg: '#101010', accent: 'invalid' } }).custom, {
    ...baseCustom, bg: '#101010',
  });
});

test('auto mode follows system color scheme and applies per-mode default colors', () => {
  const { applyTheme, defaultCustomColors, body, document, props } = loadTheme();
  const prefs = { mode: 'auto', light: 'amber', dark: '#8b5cf6', custom: { ...defaultCustomColors } };

  assert.equal(applyTheme(prefs, false), 'light');
  assert.equal(body.dataset.mode, 'light');
  assert.equal(document.documentElement.style.colorScheme, 'light');
  const lightAccent = props.get('--accent');

  assert.equal(applyTheme(prefs, true), 'dark');
  assert.equal(body.dataset.mode, 'dark');
  assert.equal(document.documentElement.style.colorScheme, 'dark');
  const darkAccent = props.get('--accent');

  assert.notEqual(lightAccent, darkAccent);
  assert.equal(applyTheme({ ...prefs, mode: 'light' }, true), 'light');
  assert.equal(applyTheme({ ...prefs, mode: 'dark' }, false), 'dark');
});

test('custom mode applies exact user colors and infers light/dark mode from surface luminance', () => {
  const { applyTheme, body, document, props } = loadTheme();
  const darkCustom = {
    bg: '#12121a', surface: '#1d1e2b', ink: '#f2f4ff',
    accent: '#a78bfa', selected: '#3b3266', grid: '#8c94b8',
  };
  assert.equal(applyTheme({ mode: 'custom', light: 'sage', dark: 'ocean', custom: darkCustom }, false), 'dark');
  assert.equal(body.dataset.mode, 'dark');
  assert.equal(document.documentElement.style.colorScheme, 'dark');
  assert.equal(props.get('--bg'), '#12121a');
  assert.equal(props.get('--surface'), '#1d1e2b');
  assert.equal(props.get('--ink'), '#f2f4ff');
  assert.equal(props.get('--accent'), '#a78bfa');
  assert.equal(props.get('--selected'), '#3b3266');
  assert.equal(props.get('--grid'), '#8c94b8');

  const lightCustom = {
    bg: '#faf5ef', surface: '#fffdf9', ink: '#2c221e',
    accent: '#c2410c', selected: '#fed7aa', grid: '#57423a',
  };
  assert.equal(applyTheme({ mode: 'custom', light: 'sage', dark: 'ocean', custom: lightCustom }, true), 'light');
  assert.equal(body.dataset.mode, 'light');
  assert.equal(props.get('--bg'), '#faf5ef');
});

test('all built-in palettes and extreme custom colors maintain readable contrast', () => {
  const { paletteIds, paletteTokens, contrastRatio } = loadTheme();
  const samples = [...paletteIds, '#ffff00', '#00ff88', '#111111', '#ffffff', '#ff44cc'];
  for (const color of samples) {
    for (const mode of ['light', 'dark']) {
      const tokens = paletteTokens(color, mode);
      assert.ok(contrastRatio(tokens['--ink'], tokens['--surface']) >= 7, `${color} ${mode} ink contrast`);
      assert.ok(contrastRatio(tokens['--accent'], tokens['--surface']) >= 4.5, `${color} ${mode} accent contrast`);
      assert.ok(contrastRatio(tokens['--deep'], '#ffffff') >= 4.5, `${color} ${mode} deep button contrast`);
    }
  }
});
