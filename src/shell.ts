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
let theme: Theme = isObject(prefs) ? themes.find(x => x === prefs.theme) ?? 'forest' : 'forest';
let sound = !isObject(prefs) || prefs.sound !== false;
let t = messages.en;
let audio: AudioContext | undefined;
function tone(frequency: number, delay = 0) {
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
  save('settings', { theme, language, sound });
  renderSound();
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
  function render() {
    const locale = language === 'auto' ? detectLanguage(navigator.languages) : language;
    t = messages[locale];
    document.documentElement.lang = locale;
    document.body.dataset.theme = theme;
    document.title = current ? current.title() + ' · ' + t.brand : t.brand;
    get('#brand').textContent = current?.title() ?? t.brand;
    get('#language span').textContent = languages[locale];
    renderSound();
    label('language', t.language);
    label('theme', t.theme);
    label('close', t.close);
    label('home', t.home);
    label('help', t.help);
    label('settings', t.settings);
    button('help').hidden = get('#home').hidden = !current;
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
    save('settings', { theme, language, sound });
    closeModal();
    render();
  }
  function draw() { paint(get<HTMLCanvasElement>('#scene'), theme); }
  let resizeId = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeId);
    resizeId = window.setTimeout(draw, 100);
  });
  function openLanguage() {
    modal(t.language);
    for (const lang of ['auto', ...locales] as const) {
      action(lang === 'auto' ? t.auto : languages[lang],
        () => { language = lang; preferences(); }, language === lang);
    }
  }
  function openTheme() {
    modal(t.theme);
    for (const name of themes) {
      const el = action(t[name], () => { theme = name; preferences(); draw(); }, theme === name);
      const swatch = document.createElement('span');
      swatch.className = 'swatch';
      const colors = landscapes[name];
      swatch.style.background = 'linear-gradient(155deg,'+colors[0]+' 25%,'+colors[2]+' 45%,'+colors[7]+' 46%,'+colors[10]+')';
      el.prepend(swatch);
    }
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
    if (current) item('homeIcon', t.home, () => { closeModal(); location.hash = ''; });
    const soundBtn = item(sound ? 'volume' : 'mute', sound ? t.soundOff : t.soundOn, () => {
      toggleSound();
      soundBtn.querySelector('use')!.setAttribute('href', sound ? '#volume' : '#mute');
      soundBtn.querySelector('span')!.textContent = sound ? t.soundOff : t.soundOn;
    });
    if (current) item('question', t.help, () => current?.help());
    const locale = language === 'auto' ? detectLanguage(navigator.languages) : language;
    item('palette', t.theme, openTheme, t[theme]);
    item('globe', t.language, openLanguage, languages[locale]);
    content.append(menu);
  }
  button('language').onclick = openLanguage;
  button('theme').onclick = openTheme;
  button('settings').onclick = openSettings;
  button('help').onclick = () => current?.help();
  window.addEventListener('languagechange', () => { if (language === 'auto') { closeModal(); render(); } });
  window.addEventListener('hashchange', route);
  draw();
  route();
}
