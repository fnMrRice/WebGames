function get<E extends HTMLElement = HTMLElement>(selector: string): E {
  const element = document.querySelector<E>(selector);
  if (!element) throw new Error('Missing element ' + selector);
  return element;
}
const button = (id: string) => get<HTMLButtonElement>('#' + id);

function setDifficultyLabel(element: HTMLElement, level: string, full: string) {
  const compact = document.createElement('span');
  compact.className = 'compact-level';
  compact.textContent = level;
  const detail = document.createElement('span');
  detail.className = 'full-level';
  detail.textContent = full;
  element.replaceChildren(compact, detail);
}

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem('mountain.' + key) ?? 'null'); }
  catch { return null; }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem('mountain.' + key, JSON.stringify(value)); }
  catch {
    get('#notice').hidden = false;
    get('#notice').textContent = t.storage;
  }
}

type LaunchDifficulty = 'easy' | 'medium' | 'hard';

interface LaunchOptions {
  readonly game?: string;
  readonly category?: CategoryFilter;
  readonly difficulty?: LaunchDifficulty;
  readonly seed?: string;
  readonly mode?: string;
  readonly size?: number;
  readonly state?: string;
  readonly fresh?: boolean;
  readonly notes?: boolean;
  readonly zoom?: number;
  readonly tap?: 'dig' | 'flag';
  readonly anim?: boolean;
  readonly start?: string;
}

const LAUNCH_PARAM_KEYS = [
  'game', 'g', 'category', 'cat', 'difficulty', 'level', 'd',
  'seed', 's', 'mode', 'size', 'state', 'mid', 'progress', 'fresh', 'new', 'notes',
  'zoom', 'tap', 'action', 'anim', 'start',
] as const;

function parseBoolParam(raw: string | null): boolean {
  if (raw === null) return false;
  const text = raw.trim().toLowerCase();
  return text === '' || text === '1' || text === 'true' || text === 'yes';
}

function parseDifficultyParam(raw: string | null): LaunchDifficulty | undefined {
  if (!raw) return undefined;
  const text = raw.trim().toLowerCase();
  if (text === 'easy' || text === '0') return 'easy';
  if (text === 'medium' || text === '1') return 'medium';
  if (text === 'hard' || text === '2') return 'hard';
  return undefined;
}

function parseLaunchQuery(search: string, hash: string): LaunchOptions {
  const searchParams = new URLSearchParams(search);
  const rawHash = hash.replace(/^#/, '');
  const catHashMatch = /^(?:cat|category)[=/]([a-z]+)$/i.exec(rawHash.trim());
  const qIndex = rawHash.indexOf('?');
  const hashId = catHashMatch ? '' : (qIndex >= 0 ? rawHash.slice(0, qIndex) : rawHash).trim().toLowerCase();
  const hashParams = qIndex >= 0 ? new URLSearchParams(rawHash.slice(qIndex + 1)) : new URLSearchParams();
  const param = (key: string): string | null => hashParams.has(key) ? hashParams.get(key) : searchParams.get(key);

  const rawGame = (param('game') ?? param('g') ?? hashId).trim().toLowerCase();
  const rawCat = (param('category') ?? param('cat') ?? catHashMatch?.[1] ?? '').trim().toLowerCase();
  const category = GAME_CATEGORIES.find(c => c === rawCat);
  const difficulty = parseDifficultyParam(param('difficulty') ?? param('level') ?? param('d'));
  const rawSeed = (param('seed') ?? param('s') ?? '').trim();
  const rawMode = (param('mode') ?? '').trim().toLowerCase();
  const rawSize = param('size');
  const parsedSize = rawSize !== null ? Number(rawSize) : NaN;
  const size = Number.isInteger(parsedSize) && parsedSize > 0 ? parsedSize : undefined;
  const rawState = (param('state') ?? param('mid') ?? param('progress') ?? '').trim();
  const fresh = parseBoolParam(param('fresh') ?? param('new'));
  const notes = parseBoolParam(param('notes'));
  const rawZoom = param('zoom');
  const parsedZoom = rawZoom !== null ? Number(rawZoom) : NaN;
  const zoom = Number.isFinite(parsedZoom) && parsedZoom > 0 ? parsedZoom : undefined;
  const rawTap = (param('tap') ?? param('action') ?? '').trim().toLowerCase();
  const tap: 'dig' | 'flag' | undefined = rawTap === 'flag' || rawTap === 'mark' ? 'flag'
    : rawTap === 'dig' || rawTap === 'reveal' ? 'dig' : undefined;
  const rawAnim = param('anim');
  const anim = rawAnim === null ? undefined : parseBoolParam(rawAnim);
  const rawStart = (param('start') ?? '').trim();

  return {
    ...(rawGame ? { game: rawGame } : {}),
    ...(category ? { category } : {}),
    ...(difficulty ? { difficulty } : {}),
    ...(rawSeed ? { seed: rawSeed } : {}),
    ...(rawMode ? { mode: rawMode } : {}),
    ...(size !== undefined ? { size } : {}),
    ...(rawState ? { state: rawState } : {}),
    ...(fresh ? { fresh: true } : {}),
    ...(notes ? { notes: true } : {}),
    ...(zoom !== undefined ? { zoom } : {}),
    ...(tap ? { tap } : {}),
    ...(anim !== undefined ? { anim } : {}),
    ...(rawStart ? { start: rawStart } : {}),
  };
}

function hasLaunchSetup(options: LaunchOptions): boolean {
  return options.difficulty !== undefined || options.seed !== undefined || options.mode !== undefined ||
    options.size !== undefined || options.state !== undefined || !!options.fresh || !!options.notes ||
    options.zoom !== undefined || options.tap !== undefined || options.anim !== undefined ||
    options.start !== undefined;
}

const prefs = read('settings');
let language: Language = isObject(prefs) ? locales.find(x => x === prefs.language) ?? 'auto' : 'auto';
const themePrefs: ThemePrefs = parseThemePrefs(prefs);
let sound = isObject(prefs) && prefs.sound === true;
let vibration = isObject(prefs) && prefs.vibration === true;
function saveSettings() {
  save('settings', {
    mode: themePrefs.mode,
    light: themePrefs.light,
    dark: themePrefs.dark,
    custom: themePrefs.custom,
    language,
    sound,
    vibration,
  });
}
let t = messages.en;
let audio: AudioContext | undefined;
function buzz(pattern: number | number[]) {
  if (!vibration || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try { navigator.vibrate(pattern); }
  catch {}
}
function vibrationPattern(frequency: number): number | number[] {
  if (frequency >= 800) return [24, 40, 24, 40, 56];
  if (frequency < 220) return [45, 45, 65];
  return frequency < 400 ? 12 : 16;
}
function tone(frequency: number, delay = 0) {
  buzz(vibrationPattern(frequency));
  if (!sound || !window.AudioContext) return;
  audio ??= new AudioContext();
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator(), volume = audio.createGain();
  osc.frequency.value = frequency;
  volume.gain.setValueAtTime(.045, start);
  volume.gain.exponentialRampToValueAtTime(.0001, start + .24);
  osc.connect(volume).connect(audio.destination);
  osc.start(start);
  osc.stop(start + .25);
}

function label(id: string, value: string) {
  const el = get('#'+id);
  el.title = value;
  el.setAttribute('aria-label', value);
}
function renderSound() {
  get('#audio use').setAttribute('href', sound ? '#volume' : '#mute');
  button('audio').classList.toggle('muted', !sound);
  label('audio', (sound ? t.soundOff : t.soundOn) + ' (M)');
}
function toggleSound() {
  sound = !sound;
  if (!sound) {
    // Closing the context silences both active and scheduled notes.
    void audio?.close();
    audio = undefined;
  } else tone(660);
  saveSettings();
  renderSound();
}
function toggleVibration() {
  vibration = !vibration;
  if (vibration) buzz(18);
  else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(0); }
    catch {}
  }
  saveSettings();
}
button('audio').onclick = toggleSound;
document.addEventListener('keydown', event => {
  if (event.key.toLowerCase() !== 'm' || event.repeat || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  if (event.target instanceof HTMLElement &&
      (event.target.isContentEditable || event.target.matches('input, textarea, select'))) return;
  event.preventDefault();
  toggleSound();
});

const dialog = get<HTMLDialogElement>('dialog');
const content = get('#content');
function closeModal() {
  dialog.close();
  document.body.classList.remove('cover');
}
function modal(title: string, cover = false) {
  document.body.classList.toggle('cover', cover);
  get('#heading').textContent = title;
  content.replaceChildren();
  if (!dialog.open) dialog.showModal();
}
function paragraph(text: string) {
  const p = document.createElement('p');
  p.textContent = text;
  content.append(p);
}
function touchActions(tap: string, hold: string) {
  return t.touchActions.replace('{tap}', tap).replace('{hold}', hold);
}
const portrait = matchMedia('(orientation: portrait)');
const roundBar = get('#roundBar');
const roundTime = get('#roundTimer time');

function displayTime(el: HTMLElement, text: string) {
  if (el.textContent !== text) el.textContent = text;
  if (roundTime.textContent !== text && !el.closest('[hidden]')) roundTime.textContent = text;
}

function updateRoundTimer(paused: boolean) {
  label('roundTimer', paused ? t.resume : t.pause);
  button('roundTimer').setAttribute('aria-pressed', String(paused));
  get('#roundTimer use').setAttribute('href', paused ? '#resumeIcon' : '#pauseIcon');
}

function pauseRound(root: HTMLElement, paused: boolean) {
  root.inert = paused;
  root.classList.toggle('round-paused', paused);
  updateRoundTimer(paused);
}

portrait.addEventListener('change', () => {
  if (!portrait.matches && document.querySelector('main.round-paused')) button('roundTimer').click();
});

function roundControls(root: HTMLElement, options: {
  level: string; time: string; restart: () => void; details: () => void;
  newGame?: () => void;
  finished: boolean; sync?: () => void; toggle?: () => void; paused?: boolean;
}) {
  if (root.hidden) return;
  roundBar.hidden = false;
  const details = button('roundDetails');
  if (options.level) details.textContent = options.level;
  else details.innerHTML = '<svg><use href="#infoIcon"/></svg>';
  label('roundDetails', options.level ? t.boardInfo + ' · ' + options.level : t.boardInfo);
  details.onclick = options.details;
  roundTime.textContent = options.time;
  button('roundTimer').disabled = options.finished;
  const toggle = () => {
    if (options.toggle) return options.toggle();
    pauseRound(root, !root.inert);
    options.sync?.();
  };
  button('roundTimer').onclick = toggle;
  label('roundRestart', t.restart);
  button('roundRestart').onclick = () => {
    if (root.inert) toggle();
    options.restart();
  };
  const newGame = button('roundNew');
  newGame.hidden = !options.newGame;
  if (options.newGame) {
    label('roundNew', t.newGame);
    get('#roundNew span').textContent = t.newGame;
    newGame.onclick = options.newGame;
  } else {
    newGame.onclick = null;
  }
  updateRoundTimer(options.paused ?? root.inert);
}

function deductionControls(root: HTMLElement, stats: HTMLElement, level: string, seed: string,
  time: string, finished: boolean, sync: () => void, restart: () => void, setup: () => void,
  newGame: () => void) {
  roundControls(root, {
    level, time, finished, sync, restart, newGame,
    details: () => roundDetails(level, seed, setup, () => {
      for (const item of stats.querySelectorAll('.cl-stat-item')) {
        paragraph(item.lastElementChild!.textContent + ' · ' + item.firstElementChild!.textContent);
      }
    }),
  });
}

function roundDetails(level: string, seed: string, setup: () => void, extra?: () => void) {
  modal(document.title + ' · ' + t.boardInfo);
  paragraph(t.difficulty + ' · ' + level + '　' + t.time + ' · ' + roundTime.textContent);
  if (seed) {
    const code = document.createElement('code');
    code.textContent = seed;
    const row = document.createElement('div');
    row.className = 'current-seed';
    row.append(t.currentSeed, code);
    content.append(row);
  }
  extra?.();
  action(t.newGame, setup);
}

function showBoardDetails(rows: [string, string | number][], seed: string, tap: string, hold: string, restart: HTMLButtonElement) {
  modal(document.title + ' · ' + t.boardInfo);
  const list = document.createElement('dl');
  list.className = 'board-details';
  rows.push([t.currentSeed, seed]);
  for (const [name, value] of rows) {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = name;
    detail.textContent = String(value);
    list.append(term, detail);
  }
  content.append(list);
  paragraph(touchActions(tap, hold));
  if (!restart.offsetWidth && !restart.disabled) {
    action(restart.title, () => restart.click()).className = 'detail-restart';
  }
}

// A hold consumes the tap. Dragging or adding a second finger cancels it.
function onBoardHold(viewport: HTMLElement, hold: (x: number, y: number) => void) {
  let timeout = 0, x = 0, y = 0;
  let handled = false;
  const cancel = () => window.clearTimeout(timeout);
  viewport.addEventListener('touchstart', event => {
    cancel();
    if (event.touches.length !== 1) return;
    handled = false;
    if (viewport.closest('.paused')) return;
    const touch = event.touches[0]!;
    x = touch.clientX;
    y = touch.clientY;
    timeout = window.setTimeout(() => {
      if (dialog.open || document.hidden || !viewport.clientWidth) return;
      handled = true;
      hold(x, y);
    }, 420);
  }, { passive: true });
  viewport.addEventListener('touchmove', event => {
    const touch = event.touches[0]!;
    if (Math.hypot(touch.clientX - x, touch.clientY - y) > 12) cancel();
  }, { passive: true });
  viewport.addEventListener('touchend', event => {
    cancel();
    if (handled && event.cancelable) event.preventDefault();
  }, { passive: false });
  viewport.addEventListener('touchcancel', cancel);
}
function action(text: string, handler: () => void, active?: boolean) {
  const el = document.createElement('button');
  el.textContent = text;
  el.className = active === undefined ? 'primary' : 'choice';
  if (active !== undefined) el.setAttribute('aria-pressed', String(active));
  if (active) el.insertAdjacentHTML('beforeend','<svg><use href="#check"/></svg>');
  el.onclick = handler;
  content.append(el);
  return el;
}
button('close').onclick = closeModal;
dialog.oncancel = e => { e.preventDefault(); closeModal(); };
dialog.onclick = e => {
  const box = dialog.getBoundingClientRect();
  if (e.target === dialog && (e.clientX < box.left || e.clientX > box.right ||
      e.clientY < box.top || e.clientY > box.bottom)) closeModal();
};

interface Game {
  id: string;
  view?: string;
  title: () => string;
  category: () => string;
  description: () => string;
  preview: () => HTMLElement;
  resumable: () => boolean;
  launch?: (options: LaunchOptions) => void;
  render: () => void;
  leave: () => void;
  help: () => void;
  newGame?: () => void;
  settings?: (container: HTMLElement) => void;
}

const bundleFactories = new Map<string, () => readonly Game[]>();
function registerBundle(name: string, factory: () => readonly Game[]) {
  bundleFactories.set(name, factory);
}

function appVersion(): string {
  return document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content.trim() ?? '';
}
function withAppVersion(url: string): string {
  const version = appVersion();
  if (!version || /^(?:[a-z]+:|\/\/|#|data:)/i.test(url)) return url;
  const sep = url.includes('?') ? '&' : '?';
  return url + sep + 'v=' + encodeURIComponent(version);
}

const loadedStyles = new Map<string, Promise<void>>();
function loadStyle(href: string): Promise<void> {
  const existing = loadedStyles.get(href);
  if (existing) return existing;
  const versioned = withAppVersion(href);
  if (document.querySelector(`link[rel="stylesheet"][href="${href}"], link[rel="stylesheet"][href="${versioned}"]`)) {
    const done = Promise.resolve();
    loadedStyles.set(href, done);
    return done;
  }
  const promise = new Promise<void>((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = versioned;
    link.onload = () => resolve();
    link.onerror = () => {
      loadedStyles.delete(href);
      link.remove();
      reject(new Error('Failed to load stylesheet ' + href));
    };
    document.head.append(link);
  });
  loadedStyles.set(href, promise);
  return promise;
}

const loadedScripts = new Map<string, Promise<void>>();
function loadScript(src: string): Promise<void> {
  const existing = loadedScripts.get(src);
  if (existing) return existing;
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = withAppVersion(src);
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => {
      loadedScripts.delete(src);
      script.remove();
      reject(new Error('Failed to load script ' + src));
    };
    document.head.append(script);
  });
  loadedScripts.set(src, promise);
  return promise;
}

function activeLocale(): Locale {
  return language === 'auto' ? detectLanguage(navigator.languages) : language;
}

function launch(entries: readonly GameEntry[]) {
  mountSvgSprite();
  let current: Game | undefined;
  let currentEntry: GameEntry | undefined;
  let routeToken = 0;
  let activeCategory: CategoryFilter = 'all';
  let lastLaunchKey = '';

  const loadedGames = new Map<string, Game>();
  const bundlePromises = new Map<string, Promise<void>>();
  const lobby = get('#lobby');
  document.addEventListener('pointerdown', event => {
    const open = lobby.querySelector('.feature.is-open');
    if (open && !open.contains(event.target as Node)) open.classList.remove('is-open');
  });

  const allViews = new Set(entries.map(e => e.view));

  function categoryLabel(cat: CategoryFilter): string {
    switch (cat) {
      case 'all': return t.catAll;
      case 'numbers': return t.catNumbers;
      case 'mines': return t.catMines;
      case 'cube': return t.catCube;
      case 'shading': return t.catShading;
      case 'loops': return t.catLoops;
      case 'deduction': return t.catDeduction;
    }
  }

  async function ensureEntryLoaded(entry: GameEntry): Promise<Game> {
    const cached = loadedGames.get(entry.id);
    if (cached) return cached;

    let pending = bundlePromises.get(entry.bundle);
    if (!pending) {
      pending = (async () => {
        await Promise.all(entry.styles.map(loadStyle));
        if (!bundleFactories.has(entry.bundle)) {
          for (const src of entry.scripts) await loadScript(src);
        }
        const factory = bundleFactories.get(entry.bundle);
        if (!factory) throw new Error('Missing bundle factory ' + entry.bundle);
        for (const game of factory()) {
          loadedGames.set(game.id, game);
        }
      })().catch(err => {
        bundlePromises.delete(entry.bundle);
        throw err;
      });
      bundlePromises.set(entry.bundle, pending);
    }

    await pending;
    const game = loadedGames.get(entry.id);
    if (!game) throw new Error('Game not registered in bundle: ' + entry.id);
    return game;
  }

  function listGames() {
    const locale = activeLocale();
    lobby.replaceChildren();

    const tabs = document.createElement('div');
    tabs.className = 'lobby-tabs';
    tabs.setAttribute('role', 'tablist');
    for (const cat of GAME_CATEGORIES) {
      const count = filterCatalog(entries, cat).length;
      if (cat !== 'all' && count === 0) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lobby-tab';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(activeCategory === cat));
      const labelSpan = document.createElement('span');
      labelSpan.textContent = categoryLabel(cat);
      const badge = document.createElement('small');
      badge.textContent = String(count);
      btn.append(labelSpan, badge);
      btn.onclick = () => {
        if (activeCategory === cat) return;
        activeCategory = cat;
        const targetHash = cat === 'all' ? '' : '#?cat=' + cat;
        try {
          const url = new URL(location.href);
          url.searchParams.delete('cat');
          url.searchParams.delete('category');
          history.replaceState(null, '', url.pathname + url.search + targetHash);
        } catch {
          location.hash = targetHash;
        }
        listGames();
      };
      tabs.append(btn);
    }
    lobby.append(tabs);

    const filtered = filterCatalog(entries, activeCategory);
    const grid = document.createElement('div');
    grid.className = 'lobby-grid';
    for (const entry of filtered) {
      const loaded = loadedGames.get(entry.id);
      const titleText = loaded ? loaded.title() : entry.titles[locale];
      const isResumable = loaded ? loaded.resumable() : entry.resumable();

      const card = document.createElement('article');
      card.className = 'feature panel';
      card.dataset.game = entry.id;
      const copy = document.createElement('div');
      copy.className = 'copy';
      const h2 = document.createElement('h2');
      h2.textContent = titleText;
      const controls = document.createElement('div');
      controls.className = 'lobby-actions';
      const play = document.createElement('a');
      play.href = '#' + entry.id;
      play.className = 'play';
      play.textContent = isResumable ? t.resume : t.newGame;
      play.setAttribute('aria-label', titleText + ' · ' + play.textContent);
      play.insertAdjacentHTML('beforeend','<svg><use href="#arrowRight"/></svg>');
      controls.append(play);
      if (isResumable) {
        const start = document.createElement('button');
        start.type = 'button';
        start.className = 'play';
        start.textContent = t.newGame;
        start.setAttribute('aria-label', titleText + ' · ' + t.newGame);
        start.onclick = () => {
          modal(titleText + ' · ' + t.newGame);
          paragraph(t.abandonGame);
          action(t.newGame, () => {
            history.pushState(null, '', play.hash);
            route(true);
          });
          action(t.cancel, closeModal).className = 'cancel-reset';
        };
        controls.append(start);
      }
      card.onclick = event => {
        if (controls.contains(event.target as Node)) return;
        const pointer = (event as PointerEvent).pointerType;
        const mouse = pointer ? pointer === 'mouse' : matchMedia('(hover: hover)').matches;
        if (!mouse) card.classList.add('is-open');
      };
      copy.append(h2, controls);
      const art = document.createElement('div');
      art.className = 'art';
      art.setAttribute('aria-hidden', 'true');
      art.append(loaded ? loaded.preview() : entry.preview());
      card.append(copy, art);
      grid.append(card);
    }
    lobby.append(grid);
  }
  const colorScheme = window.matchMedia?.('(prefers-color-scheme: dark)');
  const systemDark = () => !!colorScheme?.matches;
  const activeMode = () => resolveThemeMode(themePrefs.mode, systemDark(), themePrefs.custom);
  function syncTheme() { applyTheme(themePrefs, systemDark()); }
  function colorName(color: string) {
    return isPaletteId(color) ? t[color] : color.toUpperCase();
  }
  function themeSummary() {
    if (themePrefs.mode === 'custom') return t.modeCustom;
    const modeLabel = themePrefs.mode === 'auto' ? t.modeAuto : themePrefs.mode === 'light' ? t.modeLight : t.modeDark;
    return modeLabel + ' · ' + colorName(themePrefs[activeMode()]);
  }
  function render() {
    const locale = activeLocale();
    t = messages[locale];
    document.documentElement.lang = locale;
    syncTheme();
    const title = current ? current.title() : currentEntry ? currentEntry.titles[locale] : t.brand;
    document.title = title;
    get('#brand').textContent = current ? current.title() : currentEntry ? currentEntry.titles[locale] : '';
    get('#language span').textContent = languages[locale];
    renderSound();
    label('language', t.language);
    label('theme', t.theme);
    label('close', t.close);
    label('back', t.home);
    label('help', t.help);
    label('settings', t.settings);
    renderUpdateBanner();
    const inGame = !!(current || currentEntry);
    button('help').hidden = !current;
    get('#back').hidden = !inGame;
    button('language').hidden = inGame;
    lobby.hidden = inGame;
    if (current) current.render();
    else if (!currentEntry) listGames();
  }
  function hideAllViews() {
    for (const id of allViews) get('#' + id).hidden = true;
  }
  function clearLaunchSearch() {
    const url = new URL(location.href);
    let changed = false;
    for (const k of LAUNCH_PARAM_KEYS) {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        changed = true;
      }
    }
    if (changed || url.hash) {
      history.pushState(null, '', url.pathname + url.search);
    }
  }
  function applyLaunchIfNeeded(game: Game, options: LaunchOptions, launchKey: string) {
    if (!hasLaunchSetup(options) || launchKey === lastLaunchKey) return;
    lastLaunchKey = launchKey;
    game.launch?.(options);
  }
  function route(startNew = false) {
    const token = ++routeToken;
    closeModal();
    current?.leave();
    roundBar.hidden = true;
    document.querySelectorAll<HTMLElement>('main.round-paused').forEach(root => pauseRound(root, false));
    current = undefined;
    const launchOptions = parseLaunchQuery(location.search, location.hash);
    const launchKey = location.search + '|' + location.hash;
    if (launchOptions.category && !launchOptions.game) {
      activeCategory = launchOptions.category;
    }
    const entry = entries.find(e => e.id === launchOptions.game);
    currentEntry = entry;
    const notice = get('#notice');

    if (!entry) {
      if (launchOptions.category) activeCategory = launchOptions.category;
      else if (!location.hash && !location.search) activeCategory = 'all';
      lastLaunchKey = '';
      notice.hidden = true;
      hideAllViews();
      render();
      window.scrollTo(0, 0);
      return;
    }

    function showGame(game: Game) {
      notice.hidden = true;
      current = game;
      if (!startNew) applyLaunchIfNeeded(game, launchOptions, launchKey);
      const view = game.view ?? game.id;
      for (const id of allViews) get('#' + id).hidden = id !== view;
      render();
      window.scrollTo(0, 0);
      if (startNew) game.newGame?.();
    }

    const cached = loadedGames.get(entry.id);
    if (cached) {
      showGame(cached);
      return;
    }

    hideAllViews();
    render();
    notice.textContent = t.loadingGame;
    notice.hidden = false;

    void ensureEntryLoaded(entry).then(game => {
      if (token !== routeToken) return;
      showGame(game);
    }).catch(() => {
      if (token !== routeToken) return;
      currentEntry = undefined;
      hideAllViews();
      render();
      notice.textContent = t.loadFailed;
      notice.hidden = false;
    });
  }
  function preferences() {
    saveSettings();
    closeModal();
    render();
  }
  function openLanguage() {
    modal(t.language);
    for (const lang of ['auto', ...locales] as const) {
      action(lang === 'auto' ? t.auto : languages[lang],
        () => { language = lang; preferences(); }, language === lang);
    }
  }
  function openTheme() {
    modal(t.theme);
    let editing: ResolvedMode = themePrefs.mode === 'light' ? 'light'
      : themePrefs.mode === 'dark' ? 'dark'
      : activeMode();
    const panel = document.createElement('div');
    panel.className = 'theme-panel';
    content.append(panel);

    function createPreview(labelText: string, badgeText: string) {
      const preview = document.createElement('div');
      preview.className = 'theme-preview';
      const card = document.createElement('div');
      card.className = 'theme-preview-card';
      const cells = document.createElement('div');
      cells.className = 'theme-preview-cells';
      const c1 = document.createElement('span');
      c1.textContent = '5';
      const c2 = document.createElement('span');
      c2.textContent = '9';
      const c3 = document.createElement('span');
      c3.textContent = '3';
      cells.append(c1, c2, c3);
      const pvLabel = document.createElement('span');
      pvLabel.textContent = labelText;
      card.append(cells, pvLabel);
      const pvBtn = document.createElement('span');
      pvBtn.className = 'theme-preview-btn';
      pvBtn.textContent = badgeText;
      preview.append(card, pvBtn);

      function applyPreview(tk: Record<string, string>, nextBadge?: string) {
        preview.style.setProperty('--pv-bg', tk['--bg']!);
        preview.style.setProperty('--pv-surface', tk['--surface']!);
        preview.style.setProperty('--pv-border', tk['--border']!);
        preview.style.setProperty('--pv-ink', tk['--ink']!);
        preview.style.setProperty('--pv-deep', tk['--deep']!);
        c1.style.background = tk['--wash']!;
        c1.style.color = tk['--ink']!;
        c2.style.background = tk['--selected']!;
        c2.style.color = tk['--entry']!;
        c2.style.boxShadow = 'inset 0 0 0 1.5px ' + tk['--accent']!;
        c3.style.background = tk['--match']!;
        c3.style.color = tk['--ink']!;
        if (nextBadge !== undefined) pvBtn.textContent = nextBadge;
      }
      return { preview, applyPreview };
    }

    function renderThemeDialog() {
      panel.replaceChildren();
      // 1. Appearance mode selector
      const modeSection = document.createElement('div');
      modeSection.className = 'theme-section';
      const modeTitle = document.createElement('div');
      modeTitle.className = 'theme-label';
      modeTitle.textContent = t.appearance;
      const modes = document.createElement('div');
      modes.className = 'theme-modes';
      const modeItems: readonly [ThemeMode, string][] = [
        ['auto', t.modeAuto],
        ['light', t.modeLight],
        ['dark', t.modeDark],
        ['custom', t.modeCustom],
      ];
      for (const [m, text] of modeItems) {
        const el = document.createElement('button');
        el.textContent = text;
        el.setAttribute('aria-pressed', String(themePrefs.mode === m));
        el.onclick = () => {
          themePrefs.mode = m;
          if (m === 'light' || m === 'dark') editing = m;
          else if (m === 'auto') editing = systemDark() ? 'dark' : 'light';
          saveSettings();
          syncTheme();
          renderThemeDialog();
        };
        modes.append(el);
      }
      modeSection.append(modeTitle, modes);

      // 2a. Custom multi-color editor
      if (themePrefs.mode === 'custom') {
        const customSection = document.createElement('div');
        customSection.className = 'theme-section';
        const header = document.createElement('div');
        header.className = 'theme-label-row';
        const heading = document.createElement('span');
        heading.className = 'theme-label';
        heading.textContent = t.modeCustom;
        const resetBtn = document.createElement('button');
        resetBtn.className = 'theme-reset';
        resetBtn.textContent = t.resetColors;
        resetBtn.onclick = () => {
          themePrefs.custom = { ...defaultCustomColors };
          saveSettings();
          syncTheme();
          renderThemeDialog();
        };
        header.append(heading, resetBtn);

        const { preview, applyPreview } = createPreview(t.modeCustom, t.theme);
        const grid = document.createElement('div');
        grid.className = 'custom-color-grid';
        const customFields: readonly [CustomColorKey, string][] = [
          ['bg', t.customBg],
          ['surface', t.customSurface],
          ['ink', t.customInk],
          ['accent', t.customAccent],
          ['selected', t.customSelected],
          ['grid', t.customGrid],
        ];
        for (const [key, labelText] of customFields) {
          const item = document.createElement('label');
          item.className = 'custom-color-item';
          const chip = document.createElement('span');
          chip.className = 'custom-color-chip';
          chip.style.background = themePrefs.custom[key];
          const meta = document.createElement('span');
          meta.className = 'custom-color-meta';
          const name = document.createElement('b');
          name.textContent = labelText;
          const hex = document.createElement('small');
          hex.textContent = themePrefs.custom[key].toUpperCase();
          meta.append(name, hex);
          const input = document.createElement('input');
          input.type = 'color';
          input.value = themePrefs.custom[key];
          input.setAttribute('aria-label', labelText);
          input.oninput = () => {
            const next = input.value.toLowerCase();
            themePrefs.custom[key] = next;
            chip.style.background = next;
            hex.textContent = next.toUpperCase();
            saveSettings();
            syncTheme();
            applyPreview(customTokens(themePrefs.custom));
          };
          item.append(chip, meta, input);
          grid.append(item);
        }

        applyPreview(customTokens(themePrefs.custom));
        customSection.append(header, grid, preview);
        panel.append(modeSection, customSection);
        return;
      }

      // 2b. Default palette picker (auto: Light/Dark tabs; light/dark: single Default color header)
      const colorSection = document.createElement('div');
      colorSection.className = 'theme-section';
      let activeDot: HTMLElement | null = null;
      if (themePrefs.mode === 'auto') {
        const tabs = document.createElement('div');
        tabs.className = 'theme-tabs';
        for (const target of ['light', 'dark'] as const) {
          const tab = document.createElement('button');
          tab.setAttribute('aria-pressed', String(editing === target));
          const dot = document.createElement('span');
          dot.className = 'theme-dot';
          dot.style.background = resolveColorHex(themePrefs[target]);
          if (editing === target) activeDot = dot;
          tab.append(dot, target === 'light' ? t.lightDefault : t.darkDefault);
          tab.onclick = () => {
            editing = target;
            renderThemeDialog();
          };
          tabs.append(tab);
        }
        colorSection.append(tabs);
      } else {
        editing = themePrefs.mode;
        const header = document.createElement('div');
        header.className = 'theme-label-row';
        const title = document.createElement('span');
        title.className = 'theme-label theme-label-with-dot';
        const dot = document.createElement('span');
        dot.className = 'theme-dot';
        dot.style.background = resolveColorHex(themePrefs[editing]);
        activeDot = dot;
        title.append(dot, t.defaultColor);
        header.append(title);
        colorSection.append(header);
      }

      const grid = document.createElement('div');
      grid.className = 'palette-grid';
      const currentColor = themePrefs[editing];
      for (const id of paletteIds) {
        const selected = currentColor === id;
        const item = document.createElement('button');
        item.className = 'palette-item';
        item.setAttribute('aria-pressed', String(selected));
        const swatch = document.createElement('span');
        swatch.className = 'palette-swatch';
        swatch.style.background = paletteHex[id];
        if (selected) swatch.innerHTML = '<svg><use href="#check"/></svg>';
        const name = document.createElement('span');
        name.textContent = t[id];
        item.append(swatch, name);
        item.onclick = () => {
          themePrefs[editing] = id;
          saveSettings();
          syncTheme();
          renderThemeDialog();
        };
        grid.append(item);
      }

      // Custom single-accent color picker item
      const isCustom = !isPaletteId(currentColor);
      const customItem = document.createElement('button');
      customItem.className = 'palette-item palette-custom';
      customItem.setAttribute('aria-pressed', String(isCustom));
      const customSwatch = document.createElement('span');
      customSwatch.className = isCustom ? 'palette-swatch' : 'palette-swatch rainbow';
      if (isCustom) {
        customSwatch.style.background = resolveColorHex(currentColor);
        customSwatch.innerHTML = '<svg><use href="#check"/></svg>';
      }
      const customLabel = document.createElement('span');
      customLabel.textContent = isCustom ? currentColor.toUpperCase() : t.customColor;
      const picker = document.createElement('input');
      picker.type = 'color';
      picker.value = resolveColorHex(currentColor);
      picker.setAttribute('aria-label', t.customColor);

      const previewLabel = themePrefs.mode === 'auto'
        ? (editing === 'light' ? t.lightDefault : t.darkDefault)
        : t.defaultColor;
      const { preview, applyPreview } = createPreview(previewLabel, colorName(themePrefs[editing]));

      picker.oninput = () => {
        themePrefs[editing] = picker.value.toLowerCase();
        saveSettings();
        syncTheme();
        customItem.setAttribute('aria-pressed', 'true');
        customSwatch.className = 'palette-swatch';
        customSwatch.style.background = picker.value;
        customSwatch.innerHTML = '<svg><use href="#check"/></svg>';
        customLabel.textContent = picker.value.toUpperCase();
        for (const el of grid.querySelectorAll('.palette-item:not(.palette-custom)')) {
          el.setAttribute('aria-pressed', 'false');
          el.querySelector('.palette-swatch')?.replaceChildren();
        }
        if (activeDot) activeDot.style.background = picker.value;
        applyPreview(paletteTokens(themePrefs[editing], editing), colorName(themePrefs[editing]));
      };
      customItem.append(customSwatch, customLabel, picker);
      grid.append(customItem);

      applyPreview(paletteTokens(themePrefs[editing], editing), colorName(themePrefs[editing]));
      colorSection.append(grid, preview);
      panel.append(modeSection, colorSection);
    }

    renderThemeDialog();
  }
  function openSettings() {
    modal(t.settings);
    if (current?.newGame) {
      const start = action(t.newGame, current.newGame);
      start.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true"><use href="#plus"/></svg>');
    }
    if (current?.settings) {
      current.settings(content);
      const divider = document.createElement('hr');
      divider.className = 'settings-divider';
      content.append(divider);
    }
    const menu = document.createElement('div');
    menu.className = 'settings-menu';
    function item(icon: string, text: string, handler: () => void, detail?: string) {
      const el = document.createElement('button');
      el.className = 'choice';
      el.innerHTML = '<svg><use href="#' + icon + '"/></svg>';
      const name = document.createElement('span');
      name.textContent = text;
      el.append(name);
      if (detail) {
        const sub = document.createElement('small');
        sub.textContent = detail;
        el.append(sub);
      }
      el.onclick = handler;
      menu.append(el);
      return el;
    }
    if (current) item('backIcon', t.home, () => { closeModal(); location.hash = ''; });
    const soundBtn = item(sound ? 'volume' : 'mute', sound ? t.soundOff : t.soundOn, () => {
      toggleSound();
      soundBtn.querySelector('use')!.setAttribute('href', sound ? '#volume' : '#mute');
      soundBtn.querySelector('span')!.textContent = sound ? t.soundOff : t.soundOn;
    });
    const vibBtn = item('vibrateIcon', t.vibration, () => {
      toggleVibration();
      vibBtn.setAttribute('aria-pressed', String(vibration));
      vibBtn.querySelector('small')!.textContent = vibration ? t.on : t.off;
    }, vibration ? t.on : t.off);
    vibBtn.setAttribute('aria-pressed', String(vibration));
    if (current) item('question', t.help, () => current?.help());
    const locale = language === 'auto' ? detectLanguage(navigator.languages) : language;
    item('palette', t.theme, openTheme, themeSummary());
    if (!current) item('globe', t.language, openLanguage, languages[locale]);
    content.append(menu);
  }
  const updateBanner = get('#updateBanner');
  const updateText = get('#updateBanner span');
  const updateApply = button('updateApply');
  const updateDismiss = button('updateDismiss');
  let pendingVersion: string | null = null;
  let dismissedVersion: string | null = null;
  function renderUpdateBanner() {
    updateText.textContent = t.updateReady;
    updateApply.textContent = t.updateNow;
    label('updateDismiss', t.close);
    updateBanner.hidden = !pendingVersion || pendingVersion === dismissedVersion;
  }
  updateApply.onclick = () => {
    const next = pendingVersion ?? String(Date.now());
    const url = new URL(location.href);
    url.searchParams.set('_v', next);
    location.replace(url.toString());
  };
  updateDismiss.onclick = () => {
    dismissedVersion = pendingVersion;
    updateBanner.hidden = true;
  };
  function setupVersionCheck() {
    const cleanUrl = new URL(location.href);
    if (cleanUrl.searchParams.has('_v')) {
      cleanUrl.searchParams.delete('_v');
      history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    }
    const currentVersion = document.querySelector<HTMLMetaElement>('meta[name="app-version"]')?.content.trim() ?? '';
    if (!currentVersion) return;
    let checking = false;
    let lastChecked = 0;
    const check = async (force = false) => {
      if (checking || document.hidden) return;
      const now = Date.now();
      if (!force && now - lastChecked < 60_000) return;
      checking = true;
      lastChecked = now;
      try {
        const res = await fetch('version.json?t=' + now, { cache: 'no-store' });
        if (!res.ok) return;
        const data: unknown = await res.json();
        const remote = isObject(data) && typeof data.version === 'string' ? data.version.trim() : '';
        if (remote && remote !== currentVersion) {
          pendingVersion = remote;
          renderUpdateBanner();
        }
      } catch {
        // Ignore transient offline or network failures.
      } finally {
        checking = false;
      }
    };
    window.setTimeout(() => { void check(true); }, 3000);
    window.setInterval(() => { void check(false); }, 5 * 60_000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void check(false);
    });
  }

  button('language').onclick = openLanguage;
  button('theme').onclick = openTheme;
  button('settings').onclick = openSettings;
  button('help').onclick = () => current?.help();
  get('#back').onclick = event => {
    const targetHash = activeCategory === 'all' ? '' : '#?cat=' + activeCategory;
    if (location.search || targetHash) {
      event.preventDefault();
      if (location.search) clearLaunchSearch();
      if (location.hash !== targetHash) location.hash = targetHash;
      else route();
    }
  };
  window.addEventListener('languagechange', () => { if (language === 'auto') { closeModal(); render(); } });
  colorScheme?.addEventListener?.('change', () => { if (themePrefs.mode === 'auto') syncTheme(); });
  window.addEventListener('hashchange', () => route());
  window.addEventListener('popstate', () => route());
  setupVersionCheck();
  route();
}
