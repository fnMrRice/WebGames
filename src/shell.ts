function get<E extends HTMLElement = HTMLElement>(selector: string): E {
  const element = document.querySelector<E>(selector);
  if (!element) throw new Error('Missing element ' + selector);
  return element;
}
const button = (id: string) => get<HTMLButtonElement>('#' + id);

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
  render: () => void;
  leave: () => void;
  help: () => void;
  settings?: (container: HTMLElement) => void;
}

function launch(games: readonly Game[]) {
  let current: Game | undefined;
  const lobby = get('#lobby');
  function listGames() {
    lobby.replaceChildren();
    for (const game of games) {
      const card = document.createElement('article');
      card.className = 'feature panel';
      const copy = document.createElement('div');
      copy.className = 'copy';
      const category = document.createElement('div');
      category.className = 'category';
      category.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>';
      category.append(game.category());
      const h2 = document.createElement('h2');
      h2.textContent = game.title();
      const p = document.createElement('p');
      p.textContent = game.description();
      const link = document.createElement('a');
      link.className = 'play';
      link.href = '#' + game.id;
      link.textContent = game.resumable() ? t.resume : t.play;
      link.insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>');
      copy.append(category, h2, p, link);
      const art = document.createElement('a');
      art.className = 'art';
      art.href = link.href;
      art.setAttribute('aria-label', game.title());
      art.tabIndex = -1;
      art.append(game.preview());
      card.append(copy, art);
      lobby.append(card);
    }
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
    const locale = language === 'auto' ? detectLanguage(navigator.languages) : language;
    t = messages[locale];
    document.documentElement.lang = locale;
    syncTheme();
    document.title = current ? current.title() : t.home;
    get('#brand').textContent = current?.title() ?? '';
    get('#language span').textContent = languages[locale];
    renderSound();
    label('language', t.language);
    label('theme', t.theme);
    label('close', t.close);
    label('back', t.home);
    label('help', t.help);
    label('settings', t.settings);
    button('help').hidden = get('#back').hidden = !current;
    lobby.hidden = !!current;
    if (current) current.render();
    else listGames();
  }
  function route() {
    closeModal();
    current?.leave();
    current = games.find(game => game.id === location.hash.slice(1));
    const view = current?.view ?? current?.id;
    for (const game of games) {
      const id = game.view ?? game.id;
      get('#' + id).hidden = id !== view;
    }
    render();
    window.scrollTo(0,0);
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
    item('globe', t.language, openLanguage, languages[locale]);
    content.append(menu);
  }
  button('language').onclick = openLanguage;
  button('theme').onclick = openTheme;
  button('settings').onclick = openSettings;
  button('help').onclick = () => current?.help();
  window.addEventListener('languagechange', () => { if (language === 'auto') { closeModal(); render(); } });
  colorScheme?.addEventListener?.('change', () => { if (themePrefs.mode === 'auto') syncTheme(); });
  window.addEventListener('hashchange', route);
  route();
}
