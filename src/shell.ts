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

function activeLocale(): Locale {
  return language === 'auto' ? detectLanguage(navigator.languages) : language;
}

function launch(entries: readonly GameEntry[]) {
  mountSvgSprite();
  let current: Game | undefined;
  let currentEntry: GameEntry | undefined;
  let routeToken = 0;
  let activeCategory: CategoryFilter = 'all';
  let routedUrl = '';

  const { loadedGames, ensureEntryLoaded } = createGameLoader();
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
        if (activeCategory !== cat) visitLobby(cat, 'replaceState');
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
  function visitLobby(category: CategoryFilter, method: 'pushState' | 'replaceState') {
    const url = new URL(location.href);
    for (const key of LAUNCH_PARAM_KEYS) {
      if (url.searchParams.has(key)) url.searchParams.delete(key);
    }
    url.hash = category === 'all' ? '' : '?cat=' + category;
    try {
      history[method](null, '', url.href);
    } catch {
      // Some browsers restrict rewriting the query string of a local file.
      if (method === 'replaceState') location.replace(url.href);
      else location.assign(url.href);
      return;
    }
    void route();
  }
  async function route(startNew = false) {
    // Traversing one history entry can fire both popstate and hashchange.
    if (!startNew && routedUrl === location.href) return;
    routedUrl = location.href;
    const token = ++routeToken;
    const isCurrent = () => token === routeToken && routedUrl === location.href;
    closeModal();
    gameKeyHandler = undefined;
    current?.leave();
    roundBar.hidden = true;
    document.querySelectorAll<HTMLElement>('main.round-paused').forEach(root => pauseRound(root, false));
    current = undefined;
    const launchOptions = parseLaunchQuery(location.search, location.hash);
    const entry = entries.find(e => e.id === launchOptions.game);
    currentEntry = entry;
    const notice = get('#notice');

    if (launchOptions.category) activeCategory = launchOptions.category;
    if (!entry) {
      if (!launchOptions.category && !location.hash) activeCategory = 'all';
      // A game query overrides the hash links on lobby cards.
      const query = new URLSearchParams(location.search);
      if (query.has('game') || query.has('g')) {
        visitLobby(activeCategory, 'replaceState');
        return;
      }
      notice.hidden = true;
      hideAllViews();
      render();
      window.scrollTo(0, 0);
      return;
    }

    try {
      let game = loadedGames.get(entry.id);
      if (!game) {
        hideAllViews();
        render();
        notice.textContent = t.loadingGame;
        notice.hidden = false;
        game = await ensureEntryLoaded(entry);
        if (!isCurrent()) return;
      }
      notice.hidden = true;
      if (!startNew && hasLaunchSetup(launchOptions)) game.launch?.(launchOptions);
      current = game;
      gameKeyHandler = game.onKeyDown;
      const view = game.view ?? game.id;
      for (const id of allViews) get('#' + id).hidden = id !== view;
      render();
      window.scrollTo(0, 0);
      if (startNew) game.newGame?.();
    } catch (error) {
      if (!isCurrent()) return;
      console.error('Failed to open game ' + entry.id, error);
      // Drop the failed URL so clicking the same card can start a new navigation.
      visitLobby(activeCategory, 'replaceState');
      notice.textContent = t.loadFailed;
      notice.hidden = false;
    }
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
    if (current) item('backIcon', t.home, () => visitLobby(activeCategory, 'pushState'));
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
    event.preventDefault();
    visitLobby(activeCategory, 'pushState');
  };
  window.addEventListener('languagechange', () => { if (language === 'auto') { closeModal(); render(); } });
  colorScheme?.addEventListener?.('change', () => { if (themePrefs.mode === 'auto') syncTheme(); });
  window.addEventListener('hashchange', () => route());
  window.addEventListener('popstate', () => route());
  setupVersionCheck();
  route();
}
