const themeModes = ['auto', 'light', 'dark', 'custom'] as const;
type ThemeMode = typeof themeModes[number];
type ResolvedMode = 'light' | 'dark';

const paletteIds = ['sage', 'teal', 'ocean', 'indigo', 'rose', 'amber', 'slate'] as const;
type PaletteId = typeof paletteIds[number];

const paletteHex: Record<PaletteId, string> = {
  sage: '#18765f',
  teal: '#0e7c86',
  ocean: '#2563eb',
  indigo: '#6d4aff',
  rose: '#c94662',
  amber: '#b86416',
  slate: '#475569',
};

const customColorKeys = ['bg', 'surface', 'ink', 'accent', 'selected', 'grid'] as const;
type CustomColorKey = typeof customColorKeys[number];
type CustomColors = Record<CustomColorKey, string>;

const defaultCustomColors: CustomColors = {
  bg: '#f4f6f8',
  surface: '#ffffff',
  ink: '#1e293b',
  accent: '#2563eb',
  selected: '#bfdbfe',
  grid: '#334155',
};

interface ThemePrefs {
  mode: ThemeMode;
  light: string;
  dark: string;
  custom: CustomColors;
}

const defaultTheme: ThemePrefs = {
  mode: 'auto',
  light: 'sage',
  dark: 'ocean',
  custom: { ...defaultCustomColors },
};

function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function isPaletteId(value: string): value is PaletteId {
  return (paletteIds as readonly string[]).includes(value);
}

function normalizeThemeColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().toLowerCase();
  if (isPaletteId(trimmed)) return trimmed;
  if (isHexColor(trimmed)) return trimmed;
  return fallback;
}

function resolveColorHex(color: string): string {
  return isPaletteId(color) ? paletteHex[color] : isHexColor(color) ? color.toLowerCase() : paletteHex.sage;
}

function parseCustomColors(raw: unknown): CustomColors {
  const result: CustomColors = { ...defaultCustomColors };
  if (!isObject(raw)) return result;
  for (const key of customColorKeys) {
    const value = raw[key];
    if (typeof value === 'string' && isHexColor(value.trim())) {
      result[key] = value.trim().toLowerCase();
    }
  }
  return result;
}

function parseThemePrefs(raw: unknown): ThemePrefs {
  if (!isObject(raw)) return { ...defaultTheme, custom: { ...defaultCustomColors } };
  const hasNew = 'mode' in raw || 'light' in raw || 'dark' in raw || 'custom' in raw;
  if (hasNew) {
    const mode = themeModes.find(m => m === raw.mode) ?? defaultTheme.mode;
    return {
      mode,
      light: normalizeThemeColor(raw.light, defaultTheme.light),
      dark: normalizeThemeColor(raw.dark, defaultTheme.dark),
      custom: parseCustomColors(raw.custom),
    };
  }
  const custom = { ...defaultCustomColors };
  switch (raw.theme) {
    case 'coast': return { mode: 'auto', light: 'ocean', dark: 'ocean', custom };
    case 'dusk': return { mode: 'auto', light: 'rose', dark: 'rose', custom };
    case 'night': return { mode: 'dark', light: defaultTheme.light, dark: 'ocean', custom };
    default: return { ...defaultTheme, custom };
  }
}

function resolveThemeMode(mode: ThemeMode, systemDark: boolean, custom?: CustomColors): ResolvedMode {
  if (mode === 'custom') return custom && luminance(custom.surface) < 0.28 ? 'dark' : 'light';
  return mode === 'auto' ? (systemDark ? 'dark' : 'light') : mode;
}

interface HSL { h: number; s: number; l: number; }

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + byte(r) + byte(g) + byte(b);
}

function rgbToHsl(r: number, g: number, b: number): HSL {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function hslHex(h: number, s: number, l: number): string {
  const [r, g, b] = hslToRgb(h, Math.max(0, Math.min(1, s)), Math.max(0, Math.min(1, l)));
  return rgbToHex(r, g, b);
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function tuneLightness(h: number, s: number, startL: number, against: string, minRatio: number, step: number): string {
  let l = startL;
  let hex = hslHex(h, s, l);
  for (let i = 0; i < 40 && contrastRatio(hex, against) < minRatio; i++) {
    l = Math.max(0.08, Math.min(0.94, l + step));
    hex = hslHex(h, s, l);
  }
  return hex;
}

function paletteTokens(color: string, mode: ResolvedMode): Record<string, string> {
  const baseHex = resolveColorHex(color);
  const { h, s } = rgbToHsl(...hexToRgb(baseHex));
  const neutral = s < 0.08;
  const tintS = neutral ? 0.04 : Math.min(s, 0.75);

  if (mode === 'light') {
    const bg = hslHex(h, neutral ? 0.03 : Math.min(s * 0.35, 0.20), 0.96);
    const surface = '#ffffff';
    const accentS = neutral ? 0.08 : Math.max(0.32, Math.min(s, 0.78));
    const accent = tuneLightness(h, accentS, 0.38, surface, 4.8, -0.02);
    const deep = tuneLightness(h, accentS, 0.34, '#ffffff', 5.0, -0.02);
    const entry = tuneLightness(h, neutral ? 0.12 : Math.max(0.45, Math.min(s, 0.85)), 0.37, surface, 4.8, -0.02);
    return {
      '--bg': bg,
      '--surface': surface,
      '--border': hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.32, 0.18), 0.88),
      '--ink': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.40, 0.26), 0.15),
      '--muted': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.25, 0.17), 0.42),
      '--accent': accent,
      '--deep': deep,
      '--entry': entry,
      '--wash': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.58, 0.42), 0.935),
      '--key': hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.42, 0.30), 0.955),
      '--match': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.70, 0.52), 0.865),
      '--selected': hslHex(h, neutral ? 0.08 : Math.min(tintS * 0.78, 0.62), 0.785),
      '--grid': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.35, 0.24), 0.29),
      '--line': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.26, 0.19), 0.78),
      '--red': '#d14343',
      '--pink': '#fde8e8',
    };
  }

  const bg = hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.32, 0.20), 0.095);
  const surface = hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.30, 0.19), 0.14);
  const accentS = neutral ? 0.10 : Math.max(0.45, Math.min(s, 0.80));
  const accent = tuneLightness(h, accentS, 0.72, surface, 5.2, 0.02);
  const deep = tuneLightness(h, neutral ? 0.10 : Math.max(0.42, Math.min(s, 0.72)), 0.40, '#ffffff', 4.6, -0.02);
  const entry = tuneLightness(h, neutral ? 0.12 : Math.max(0.55, Math.min(s, 0.88)), 0.75, surface, 5.5, 0.02);
  return {
    '--bg': bg,
    '--surface': surface,
    '--border': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.28, 0.18), 0.23),
    '--ink': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.25, 0.16), 0.93),
    '--muted': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.22, 0.16), 0.67),
    '--accent': accent,
    '--deep': deep,
    '--entry': entry,
    '--wash': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.36, 0.24), 0.20),
    '--key': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.32, 0.22), 0.205),
    '--match': hslHex(h, neutral ? 0.08 : Math.min(tintS * 0.48, 0.34), 0.285),
    '--selected': hslHex(h, neutral ? 0.10 : Math.min(tintS * 0.58, 0.42), 0.355),
    '--grid': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.32, 0.24), 0.62),
    '--line': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.26, 0.19), 0.30),
    '--red': '#ff8b8b',
    '--pink': '#4a252c',
  };
}

function mixHex(a: string, b: string, weightB: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(ar + (br - ar) * w, ag + (bg - ag) * w, ab + (bb - ab) * w);
}

function customTokens(custom: CustomColors): Record<string, string> {
  const isDark = luminance(custom.surface) < 0.28;
  const { h, s, l } = rgbToHsl(...hexToRgb(custom.accent));
  const deep = contrastRatio(custom.accent, '#ffffff') >= 4.2
    ? custom.accent
    : tuneLightness(h, Math.max(s, 0.2), Math.min(l, 0.42), '#ffffff', 4.5, -0.02);
  const bgSurfaceClose = contrastRatio(custom.bg, custom.surface) < 1.08;
  const key = bgSurfaceClose
    ? mixHex(custom.surface, custom.ink, isDark ? 0.08 : 0.05)
    : mixHex(custom.bg, custom.surface, isDark ? 0.35 : 0.45);
  return {
    '--bg': custom.bg,
    '--surface': custom.surface,
    '--border': mixHex(custom.grid, custom.surface, isDark ? 0.72 : 0.80),
    '--ink': custom.ink,
    '--muted': mixHex(custom.ink, custom.surface, 0.38),
    '--accent': custom.accent,
    '--deep': deep,
    '--entry': custom.accent,
    '--wash': mixHex(custom.selected, custom.surface, 0.66),
    '--key': key,
    '--match': mixHex(custom.selected, custom.surface, 0.34),
    '--selected': custom.selected,
    '--grid': custom.grid,
    '--line': mixHex(custom.grid, custom.surface, isDark ? 0.58 : 0.65),
    '--red': isDark ? '#ff8b8b' : '#d14343',
    '--pink': isDark ? '#4a252c' : '#fde8e8',
  };
}

function applyTheme(prefs: ThemePrefs, systemDark: boolean): ResolvedMode {
  const mode = resolveThemeMode(prefs.mode, systemDark, prefs.custom);
  const tokens = prefs.mode === 'custom'
    ? customTokens(prefs.custom)
    : paletteTokens(prefs[mode], mode);
  document.body.dataset.mode = mode;
  document.documentElement.style.colorScheme = mode;
  for (const [key, value] of Object.entries(tokens)) {
    document.body.style.setProperty(key, value);
  }
  return mode;
}
