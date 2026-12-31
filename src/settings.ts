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
let gameKeyHandler: Game['onKeyDown'];
document.addEventListener('keydown', event => {
  gameKeyHandler?.(event);
  if (event.key.toLowerCase() !== 'm' || event.repeat || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
  if (event.target instanceof HTMLElement &&
      (event.target.isContentEditable || event.target.matches('input, textarea, select'))) return;
  event.preventDefault();
  toggleSound();
});
