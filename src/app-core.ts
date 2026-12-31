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

function read(key: string, invalid: unknown = null): unknown {
  try { return JSON.parse(localStorage.getItem('mountain.' + key) ?? 'null'); }
  catch { return invalid; }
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
