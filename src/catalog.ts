type GameCategory = 'numbers' | 'mines' | 'shading' | 'loops' | 'deduction' | 'cube';
type CategoryFilter = 'all' | GameCategory;

const GAME_CATEGORIES: readonly CategoryFilter[] = ['all', 'numbers', 'mines', 'shading', 'loops', 'deduction', 'cube'];
const LOBBY_PAGE_SIZE = 6;

interface GameEntry {
  readonly id: string;
  readonly view: string;
  readonly category: GameCategory;
  readonly bundle: string;
  readonly scripts: readonly string[];
  readonly styles: readonly string[];
  readonly titles: Record<Locale, string>;
  readonly resumable: () => boolean;
  readonly preview: () => HTMLElement;
}

function filterCatalog(entries: readonly GameEntry[], category: CategoryFilter): readonly GameEntry[] {
  return category === 'all' ? entries : entries.filter(e => e.category === category);
}

function paginateCatalog<T>(items: readonly T[], page: number, pageSize = LOBBY_PAGE_SIZE): {
  readonly items: readonly T[];
  readonly page: number;
  readonly totalPages: number;
  readonly totalItems: number;
} {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page)));
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    page: safePage,
    totalPages,
    totalItems,
  };
}

function hasSavedProgress(key: string, check: (raw: Record<string, unknown>) => boolean): boolean {
  try {
    const text = localStorage.getItem('mountain.' + key);
    if (!text) return false;
    const raw: unknown = JSON.parse(text);
    return isObject(raw) && check(raw);
  } catch {
    return false;
  }
}

function catalogSvgPreview(inner: string): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'pz-preview-wrap';
  wrap.innerHTML = `<svg viewBox="0 0 120 120" class="pz-preview" aria-hidden="true">${inner}</svg>`;
  return wrap;
}

const cubeTitles = {
  cube: { 'zh-CN': '魔方', 'zh-TW': '魔術方塊', en: "Rubik's Cube", ja: 'ルービックキューブ' },
  mirror: { 'zh-CN': '镜面魔方', 'zh-TW': '鏡面魔術方塊', en: 'Mirror Cube', ja: 'ミラーキューブ' },
  pyraminx: { 'zh-CN': '金字塔', 'zh-TW': '金字塔', en: 'Pyraminx', ja: 'ピラミンクス' },
  megaminx: { 'zh-CN': '五魔方', 'zh-TW': '五魔術方塊', en: 'Megaminx', ja: 'メガミンクス' },
  sq0: { 'zh-CN': 'SQ-0', 'zh-TW': 'SQ-0', en: 'Square-0', ja: 'スクエア 0' },
  sq1: { 'zh-CN': 'SQ-1', 'zh-TW': 'SQ-1', en: 'Square-1', ja: 'スクエア 1' },
  sq2: { 'zh-CN': 'SQ-2', 'zh-TW': 'SQ-2', en: 'Square-2', ja: 'スクエア 2' },
  ssq: { 'zh-CN': '圆心 SQ-1', 'zh-TW': '圓心 SQ-1', en: 'Super SQ-1', ja: 'スーパー SQ-1' },
  gear: { 'zh-CN': '齿轮魔方', 'zh-TW': '齒輪魔術方塊', en: 'Gear Cube', ja: 'ギアキューブ' },
  gearcyl: { 'zh-CN': '齿轮圆柱', 'zh-TW': '齒輪圓柱', en: 'Gear Cylinder', ja: 'ギア円柱' },
  gearball: { 'zh-CN': '齿轮球', 'zh-TW': '齒輪球', en: 'Gear Ball', ja: 'ギアボール' },
  mastermorphix: { 'zh-CN': '粽子魔方', 'zh-TW': '粽子魔術方塊', en: 'Morphix', ja: 'モルフィックス' },
  skewb: { 'zh-CN': '斜转', 'zh-TW': '斜轉', en: 'Skewb', ja: 'スキューブ' },
} satisfies Record<
  'cube' | 'mirror' | 'pyraminx' | 'megaminx' | 'sq0' | 'sq1' | 'sq2' | 'ssq' | 'gear' | 'gearcyl' | 'gearball' | 'mastermorphix' | 'skewb',
  Record<Locale, string>
>;
type CubeId = keyof typeof cubeTitles;

function cubePreview(id: CubeId): HTMLElement {
  const outline = 'stroke="#17222e" stroke-width="3" stroke-linejoin="round"';
  if (id === 'pyraminx') {
    const cuts = [100 / 3, 200 / 3];
    const seams = cuts.map(d => `M0 ${d}H${100 - d}M${d} 0V${100 - d}M0 ${d}L${d} 0`).join('');
    const face = (matrix: string, color: string) => `<g transform="matrix(${matrix})">
      <path d="M0 0H100L0 100Z" fill="${color}"/>
      <path d="${seams}" fill="none" vector-effect="non-scaling-stroke"/></g>`;
    return catalogSvgPreview(`<g ${outline}>` +
      face('-.45 .79 .22 1.01 54 8', '#0eba79') + face('.22 1.01 .57 .73 54 8', '#ef4248') + '</g>');
  }
  if (id === 'mastermorphix') {
    // Pillowed (bulging curved) tetrahedron with curved 3x3 Morphix cuts (distinct from flat Pyraminx)
    return catalogSvgPreview(`
      <g ${outline}>
        <path d="M60 11 Q20 33 14 78 Q38 103 66 108 Q64 58 60 11 Z" fill="#ffdb19"/>
        <path d="M60 11 Q100 33 106 78 Q88 101 66 108 Q64 58 60 11 Z" fill="#1874ee"/>
        <path d="M14 78 Q42 114 66 108 Q92 103 106 78 Q86 96 66 108 Q38 103 14 78 Z" fill="#ef4248"/>
        <path d="M29 44 Q46 53 63 54 M19 67 Q42 79 65 82" fill="none"/>
        <path d="M91 44 Q77 53 63 54 M101 67 Q83 79 65 82" fill="none"/>
        <path d="M40 24 Q33 58 34 95 M52 17 Q49 59 51 104" fill="none"/>
        <path d="M80 24 Q87 58 86 95 M68 17 Q71 59 73 104" fill="none"/>
      </g>`);
  }
  if (id === 'megaminx') {
    const pent = (cx: number, cy: number, r: number, rot: number) =>
      Array.from({ length: 5 }, (_, i) => {
        const a = rot + (i * 2 * Math.PI) / 5;
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      }).join(' ');
    return catalogSvgPreview(`
      <g ${outline}>
        <polygon points="${pent(60, 60, 48, -Math.PI / 2)}" fill="#17222e"/>
        <polygon points="${pent(60, 42, 20, -Math.PI / 2)}" fill="#f8fafc"/>
        <polygon points="41,49 60,62 49,88 24,78 24,54" fill="#0eba79"/>
        <polygon points="79,49 96,54 96,78 71,88 60,62" fill="#ef4248"/>
        <polygon points="49,88 71,88 60,108" fill="#ffdb19"/>
        <polygon points="60,14 41,24 24,54 41,49" fill="#a855f7"/>
        <polygon points="60,14 79,24 96,54 79,49" fill="#1874ee"/>
        <polygon points="${pent(60, 42, 9, -Math.PI / 2)}" fill="#f8fafc"/>
      </g>`);
  }
  if (id === 'gearcyl') {
    // 3D Gear Cylinder: elliptical top cap + curved cylinder wall with gear notches
    return catalogSvgPreview(`
      <g ${outline}>
        <path d="M22 36 V84 A38 17 0 0 0 98 84 V36 Z" fill="#f8fafc"/>
        <path d="M60 53 V101 A38 17 0 0 0 98 84 V36 A38 17 0 0 1 60 53 Z" fill="#ef4248"/>
        <path d="M22 36 V84 A38 17 0 0 0 42 98 V50 A38 17 0 0 1 22 36 Z" fill="#1874ee"/>
        <ellipse cx="60" cy="36" rx="38" ry="17" fill="#1874ee"/>
        <path d="M22 36 H98 M60 19 V53 M33 24 L87 48 M33 48 L87 24" fill="none"/>
        <path d="M22 53 A38 17 0 0 0 98 53 M22 70 A38 17 0 0 0 98 70" fill="none"/>
        <path d="M42 50 V98 M78 50 V98" fill="none"/>
      </g>`);
  }
  if (id === 'gearball') {
    // 3D Gear Ball: spherical contour with curved meridian/latitude gear cuts
    return catalogSvgPreview(`
      <g ${outline}>
        <circle cx="60" cy="60" r="46" fill="#f8fafc"/>
        <path d="M16 46 A46 46 0 0 1 104 46 Q60 66 16 46 Z" fill="#1874ee"/>
        <path d="M60 56 Q96 52 104 46 A46 46 0 0 1 60 106 Z" fill="#ef4248"/>
        <path d="M16 46 Q60 66 104 46 M18 76 Q60 92 102 76" fill="none"/>
        <path d="M60 14 V106 M34 22 Q44 60 34 98 M86 22 Q76 60 86 98" fill="none"/>
        <circle cx="60" cy="60" r="46" fill="none"/>
      </g>`);
  }
  const grid = 'M0 20H60M0 40H60M20 0V60M40 0V60';
  const mirrorGrid = 'M0 14H60M0 38H60M15 0V60M40 0V60';
  const gearCuts = 'M0 20H60M0 40H60M20 0V60M40 0V60M20 20 40 40M40 20 20 40';
  const diamond = 'M30 0 60 30 30 60 0 30Z';
  const ring = 'M0 20H60M0 40H60M22 0V20M38 0V20M22 40V60M38 40V60';
  const sq1Top = 'M22 0 38 60M38 0 22 60M0 22 60 38M0 38 60 22';
  const sq2Top = sq1Top + 'M0 0 60 60M60 0 0 60';
  const sq2Ring = ring + 'M10 0V20M50 0V20M10 40V60M50 40V60';
  const face = (matrix: string, color: string, cuts: string) => `<g transform="matrix(${matrix})" ${outline}>
    <rect width="60" height="60" rx="2" fill="${color}"/><path d="${cuts}" fill="none"/></g>`;
  if (id === 'mirror') {
    return catalogSvgPreview(
      face('.8 .4 -.8 .4 60 8', '#e6edf5', mirrorGrid) +
      face('.8 .4 0 .95 12 32', '#cbd7e6', mirrorGrid) +
      face('.8 -.4 0 .95 60 56', '#b7c7db', mirrorGrid),
    );
  }
  if (id === 'gear') {
    return catalogSvgPreview(
      face('.8 .4 -.8 .4 60 8', '#1874ee', gearCuts) +
      face('.8 .4 0 .95 12 32', '#f8fafc', gearCuts) +
      face('.8 -.4 0 .95 60 56', '#ef4248', gearCuts),
    );
  }
  if (id === 'sq0') {
    const sq0Top = 'M22 0 38 60M0 38 60 22';
    const sq0Wall = 'M0 20H60M0 40H60M38 0V60';
    return catalogSvgPreview(
      face('.8 .4 -.8 .4 60 8', '#f6faff', sq0Top) +
      face('.8 .4 0 .95 12 32', '#0eba79', sq0Wall) +
      face('.8 -.4 0 .95 60 56', '#ef4248', 'M0 20H60M0 40H60M22 0V20M22 40V60'),
    );
  }
  if (id === 'ssq') {
    // Super SQ-1: standard SQ-1 with iconic central circle split in two semicircles on top
    return catalogSvgPreview(
      `<g transform="matrix(.8 .4 -.8 .4 60 8)" ${outline}>` +
      `<rect width="60" height="60" rx="2" fill="#f6faff"/><path d="${sq1Top}" fill="none"/>` +
      `<circle cx="30" cy="30" r="14" fill="#f6faff"/><path d="M22 18 38 42" fill="none"/></g>` +
      face('.8 .4 0 .95 12 32', '#0eba79', ring + 'M38 20V40') +
      face('.8 -.4 0 .95 60 56', '#ef4248', ring),
    );
  }
  if (id === 'sq2') {
    return catalogSvgPreview(
      face('.8 .4 -.8 .4 60 8', '#f6faff', sq2Top) +
      face('.8 .4 0 .95 12 32', '#0eba79', sq2Ring + 'M38 20V40') +
      face('.8 -.4 0 .95 60 56', '#ef4248', sq2Ring),
    );
  }
  const cuts = id === 'skewb' ? diamond : grid;
  return catalogSvgPreview(face('.8 .4 -.8 .4 60 8', '#f6faff', id === 'sq1' ? sq1Top : cuts) +
    face('.8 .4 0 .95 12 32', '#0eba79', id === 'sq1' ? ring + 'M38 20V40' : cuts) +
    face('.8 -.4 0 .95 60 56', '#ef4248', id === 'sq1' ? ring : cuts));
}

function cubeOrder() {
  const saved = read('cube.order');
  const n = isObject(saved) && typeof saved.n === 'number' ? saved.n : 3;
  return { n, arrows: isObject(saved) && saved.arrows === true };
}

function cubeSlot(id: CubeId | Twisty.PuzzleId, order = cubeOrder()): string {
  return id === 'cube' ? 'cube.v2.' + order.n + (order.arrows ? '.arrows' : '.plain') : id + '.v1';
}

function cubeEntrySlot(id: CubeId): string {
  if (id === 'sq0' || id === 'sq2' || id === 'ssq') {
    const key = id === 'sq0' ? 'cube.sq0Layers' : id === 'sq2' ? 'cube.sq2Layers' : 'cube.ssqLayers';
    const lv = read(key);
    const def = id === 'ssq' ? 2 : 3;
    const layers = lv === 2 || lv === 3 || lv === 4 || lv === 5 || lv === 6 ? lv : def;
    return `${id}_${layers}.v1`;
  }
  return cubeSlot(id);
}

const cubeEntries = (Object.keys(cubeTitles) as CubeId[]).map(id => ({
  id, view: 'cube', category: 'cube', bundle: 'cube',
  scripts: ['dist/vendor/three.min.js', 'dist/games/cube.js'],
  styles: ['static/styles/cube.css'],
  titles: cubeTitles[id],
  resumable: () => hasSavedProgress(cubeEntrySlot(id), raw => raw.playing === true),
  preview: () => cubePreview(id),
} satisfies GameEntry));

function createCatalog(): readonly GameEntry[] {
  const sudokuResumable = (key: string) => () =>
    hasSavedProgress(key, raw => raw.started === true && raw.won !== true);

  const puzzleResumable = (key: string, arrayKey: string) => () =>
    hasSavedProgress(key, raw => {
      const g = raw.game;
      if (!isObject(g)) return false;
      const arr = g[arrayKey];
      return Array.isArray(arr) && arr.some(v => typeof v === 'number' && v !== 0);
    });

  return [
    {
      id: 'sudoku',
      view: 'sudoku',
      category: 'numbers',
      bundle: 'sudoku',
      scripts: ['dist/games/sudoku.js'],
      styles: [],
      titles: { 'zh-CN': '经典数独', 'zh-TW': '經典數獨', en: 'Classic Sudoku', ja: '数独' },
      resumable: sudokuResumable('sudoku.v1'),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)" stroke="var(--grid)" stroke-width="2.4"/>
        <path d="M42.7 8v104M77.3 8v104M8 42.7h104M8 77.3h104" stroke="var(--grid)" stroke-width="2"/>
        <path d="M25.3 8v104M60 8v104M94.7 8v104M8 25.3h104M8 60h104M8 94.7h104" stroke="var(--line)" stroke-width="0.9"/>
        <rect x="42.7" y="42.7" width="17.3" height="17.3" fill="var(--selected)"/>
        <g font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle" fill="var(--ink)">
          <text x="16.7" y="20">5</text><text x="34" y="20">3</text><text x="68.7" y="20">7</text>
          <text x="16.7" y="37">6</text><text x="51.3" y="37">1</text><text x="68.7" y="37">9</text>
          <text x="34" y="55">9</text><text x="51.3" y="55" fill="var(--accent)">5</text><text x="103" y="55">6</text>
          <text x="16.7" y="72">8</text><text x="68.7" y="72">6</text><text x="103" y="72">3</text>
          <text x="51.3" y="90">8</text><text x="86" y="90">2</text><text x="103" y="106">9</text>
        </g>
      `),
    },
    {
      id: 'jigsaw',
      view: 'sudoku',
      category: 'numbers',
      bundle: 'sudoku',
      scripts: ['dist/games/sudoku.js'],
      styles: [],
      titles: { 'zh-CN': '异形数独', 'zh-TW': '異形數獨', en: 'Jigsaw Sudoku', ja: 'ジグソー数独' },
      resumable: sudokuResumable('jigsaw.v1'),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)" stroke="var(--grid)" stroke-width="2.4"/>
        <path d="M8 8h52v26H34v26H8z" fill="var(--wash)"/>
        <path d="M60 8h52v52H86V34H60z" fill="var(--match)" opacity="0.6"/>
        <path d="M8 60h52v52H8z" fill="var(--match)" opacity="0.45"/>
        <path d="M60 60h52v52H60z" fill="var(--wash)" opacity="0.8"/>
        <path d="M60 8v26H34v26H8 M60 34h26v26h26 M60 60v52" fill="none" stroke="var(--grid)" stroke-width="2.4"/>
        <g font-family="system-ui,sans-serif" font-size="13" font-weight="700" text-anchor="middle" fill="var(--ink)">
          <text x="21" y="26">4</text><text x="47" y="26">7</text><text x="98" y="26">2</text>
          <text x="73" y="52" fill="var(--accent)">9</text><text x="21" y="78">1</text>
          <text x="47" y="102">8</text><text x="98" y="102">5</text>
        </g>
      `),
    },
    {
      id: 'calcudoku',
      view: 'puzzleView',
      category: 'numbers',
      bundle: 'calcudoku',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/calcudoku.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '算术数独', 'zh-TW': '算術數獨', en: 'Calcudoku', ja: '計算数独' },
      resumable: puzzleResumable('puzzle.calcudoku.v1', 'values'),
      preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="80" height="40" fill="var(--wash)" opacity="0.5"/>
        <rect x="80" y="0" width="40" height="80" fill="var(--match)" opacity="0.45"/>
        <rect x="0" y="40" width="40" height="80" fill="var(--match)" opacity="0.45"/>
        <rect x="40" y="80" width="80" height="40" fill="var(--wash)" opacity="0.5"/>
        <path d="M40 0v120M80 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1"/>
        <path d="M80 0v80H40V40H0 M40 40v80 M40 80h80" fill="none" stroke="var(--ink)" stroke-width="2.8"/>
        <g font-size="11" font-weight="700" fill="var(--accent)" font-family="system-ui,sans-serif">
          <text x="6" y="14">5+</text><text x="86" y="14">6×</text><text x="6" y="54">1−</text><text x="46" y="54">2</text><text x="46" y="94">3+</text>
        </g>
        <g font-size="17" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="20" y="32">2</text><text x="60" y="32">3</text><text x="100" y="32">1</text>
          <text x="60" y="72">2</text>
        </g>
      `),
    },
    {
      id: 'mines',
      view: 'mines',
      category: 'mines',
      bundle: 'mines',
      scripts: ['dist/games/mines.js'],
      styles: ['static/styles/mines.css'],
      titles: { 'zh-CN': '经典扫雷', 'zh-TW': '經典踩地雷', en: 'Classic Minesweeper', ja: 'マインスイーパー' },
      resumable: () => hasSavedProgress('mines.v1', raw => raw.state === 'playing'),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <rect x="10" y="10" width="25" height="25" fill="var(--key)"/><rect x="35" y="10" width="25" height="25" fill="var(--key)"/>
        <rect x="10" y="35" width="25" height="25" fill="var(--key)"/><rect x="85" y="85" width="25" height="25" fill="var(--key)"/>
        <path d="M35 10v100M60 10v100M85 10v100M10 35h100M10 60h100M10 85h100" stroke="var(--line)" stroke-width="1.2"/>
        <path d="M22 16v13M22 16l9 3.5-9 3.5z" fill="#f76145" stroke="#d84934" stroke-width="1.4"/>
        <g font-family="system-ui,sans-serif" font-size="14" font-weight="800" text-anchor="middle">
          <text x="72.5" y="27" fill="#2563eb">1</text>
          <text x="47.5" y="52" fill="#16a34a">2</text>
          <text x="72.5" y="52" fill="#2563eb">1</text>
          <text x="47.5" y="77" fill="#dc2626">3</text>
          <text x="72.5" y="77" fill="#16a34a">2</text>
        </g>
        <circle cx="97.5" cy="97.5" r="6" fill="var(--ink)"/>
      `),
    },
    {
      id: 'hexcells',
      view: 'hexcells',
      category: 'mines',
      bundle: 'hexcells',
      scripts: ['dist/games/hexcells.js'],
      styles: ['static/styles/hexcells.css'],
      titles: { 'zh-CN': '蜂巢扫雷', 'zh-TW': '蜂巢掃雷', en: 'Hexcells', ja: 'ヘックスセルズ' },
      resumable: () => hasSavedProgress('hexcells.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.revealed) && g.revealed.length > 0 && g.won !== true;
      }),
      preview: () => {
        const R = 19, r = 17.4, s3 = Math.sqrt(3);
        const poly = (cx: number, cy: number, rad: number) =>
          Array.from({ length: 6 }, (_, i) => {
            const a = (Math.PI / 3) * i;
            return (cx + rad * Math.cos(a)).toFixed(1) + ',' + (cy + rad * Math.sin(a)).toFixed(1);
          }).join(' ');
        const cells: readonly { q: number; r: number; fill: string; stroke: string; text?: string; flower?: boolean }[] = [
          { q: 0, r: 0, fill: '#34434b', stroke: '#243036', text: '{3}' },
          { q: 0, r: -1, fill: '#f0a524', stroke: '#c78110' },
          { q: 1, r: -1, fill: '#189ee6', stroke: '#0d7bb8' },
          { q: 1, r: 0, fill: '#189ee6', stroke: '#0d7bb8', text: '2', flower: true },
          { q: 0, r: 1, fill: '#189ee6', stroke: '#0d7bb8' },
          { q: -1, r: 1, fill: '#f0a524', stroke: '#c78110' },
          { q: -1, r: 0, fill: '#34434b', stroke: '#243036', text: '1' },
        ];
        const parts = cells.map(c => {
          const cx = 60 + R * 1.5 * c.q;
          const cy = 60 + R * s3 * (c.r + c.q / 2);
          let out = `<polygon points="${poly(cx, cy, r)}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.8" stroke-linejoin="round"/>`;
          if (c.flower) {
            out += `<polygon points="${poly(cx, cy, r - 3.6)}" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="1.2" stroke-dasharray="2.5 2"/>`;
          }
          if (c.text) {
            const fs = c.text.length > 1 ? 10.5 : 12;
            out += `<text x="${cx.toFixed(1)}" y="${(cy + 0.5).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="${fs}" font-weight="700" fill="#ffffff" font-family="system-ui,sans-serif">${c.text}</text>`;
          }
          return out;
        });
        return catalogSvgPreview(parts.join(''));
      },
    },
    {
      id: 'nonogram',
      view: 'nonogram',
      category: 'shading',
      bundle: 'nonogram',
      scripts: ['dist/games/nonogram.js'],
      styles: ['static/styles/nonogram.css'],
      titles: { 'zh-CN': '黑白数织', 'zh-TW': '黑白數織', en: 'Nonogram', ja: 'ノノグラム' },
      resumable: () => hasSavedProgress('nonogram.mono.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.cells) && g.cells.some(c => c !== 0);
      }),
      preview: () => catalogSvgPreview(`
        <rect x="26" y="26" width="84" height="84" rx="8" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <g fill="var(--ink)">
          <rect x="44" y="30" width="14" height="14" rx="2"/><rect x="76" y="30" width="14" height="14" rx="2"/>
          <rect x="30" y="46" width="14" height="14" rx="2"/><rect x="44" y="46" width="14" height="14" rx="2"/><rect x="60" y="46" width="14" height="14" rx="2"/><rect x="76" y="46" width="14" height="14" rx="2"/><rect x="92" y="46" width="14" height="14" rx="2"/>
          <rect x="30" y="62" width="14" height="14" rx="2"/><rect x="44" y="62" width="14" height="14" rx="2"/><rect x="60" y="62" width="14" height="14" rx="2"/><rect x="76" y="62" width="14" height="14" rx="2"/><rect x="92" y="62" width="14" height="14" rx="2"/>
          <rect x="44" y="78" width="14" height="14" rx="2"/><rect x="60" y="78" width="14" height="14" rx="2"/><rect x="76" y="78" width="14" height="14" rx="2"/>
          <rect x="60" y="94" width="14" height="14" rx="2"/>
        </g>
        <g font-size="10" font-weight="700" fill="var(--muted)" text-anchor="middle" font-family="system-ui,sans-serif">
          <text x="51" y="20">3</text><text x="67" y="20">4</text><text x="83" y="20">3</text>
          <text x="16" y="56">5</text><text x="16" y="72">5</text><text x="16" y="88">3</text>
        </g>
      `),
    },
    {
      id: 'nonogram-color',
      view: 'nonogram',
      category: 'shading',
      bundle: 'nonogram',
      scripts: ['dist/games/nonogram.js'],
      styles: ['static/styles/nonogram.css'],
      titles: { 'zh-CN': '彩色数织', 'zh-TW': '彩色數織', en: 'Color Nonogram', ja: 'カラーノノグラム' },
      resumable: () => hasSavedProgress('nonogram.color.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.cells) && g.cells.some(c => c !== 0);
      }),
      preview: () => catalogSvgPreview(`
        <rect x="26" y="26" width="84" height="84" rx="8" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <rect x="44" y="30" width="14" height="14" rx="2" fill="#e5484d"/><rect x="76" y="30" width="14" height="14" rx="2" fill="#e5484d"/>
        <rect x="30" y="46" width="76" height="14" rx="2" fill="#e5484d"/>
        <rect x="30" y="62" width="76" height="14" rx="2" fill="#f5c418"/>
        <rect x="44" y="78" width="46" height="14" rx="2" fill="#2b7de9"/>
        <rect x="60" y="94" width="14" height="14" rx="2" fill="#8e4ec6"/>
        <g font-size="10" font-weight="700" text-anchor="middle" font-family="system-ui,sans-serif">
          <text x="16" y="56" fill="#e5484d">5</text><text x="16" y="72" fill="#d99b00">5</text><text x="16" y="88" fill="#2b7de9">3</text>
        </g>
      `),
    },
    {
      id: 'lightup',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'lightup',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/lightup.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '点灯', 'zh-TW': '點燈', en: 'Light Up', ja: 'ライトアップ' },
      resumable: puzzleResumable('puzzle.lightup.v1', 'marks'),
      preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="30" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="60" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="90" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="0" y="30" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="0" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="60" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="90" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
        <rect x="30" y="30" width="30" height="30" fill="#25323d"/>
        <rect x="90" y="90" width="30" height="30" fill="#25323d"/>
        <text x="45" y="51" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">2</text>
        <text x="105" y="111" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">1</text>
        <circle cx="15" cy="15" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
        <circle cx="75" cy="75" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
        <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.4"/>
      `),
    },
    {
      id: 'tents',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'tents',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/tents.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '帐篷与树', 'zh-TW': '帳篷與樹', en: 'Tents', ja: 'テントと木' },
      resumable: puzzleResumable('puzzle.tents.v1', 'marks'),
      preview: () => catalogSvgPreview(`
        <text x="43" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
        <text x="69" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
        <text x="95" y="20" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
        <text x="19" y="45" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
        <text x="19" y="71" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">0</text>
        <text x="19" y="97" text-anchor="middle" font-size="11" font-weight="700" fill="var(--muted)">1</text>
        <rect x="30" y="28" width="78" height="78" rx="6" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <rect x="30" y="54" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
        <rect x="56" y="28" width="26" height="26" fill="rgba(46,139,87,0.16)"/>
        <path d="M56 28v78M82 28v78M30 54h78M30 80h78" stroke="var(--line)" stroke-width="1.2"/>
        <polygon points="43,33 52,49 34,49" fill="#e06d3b"/>
        <polygon points="69,59 78,74 60,74" fill="#2e8b57"/>
        <polygon points="95,85 104,101 86,101" fill="#e06d3b"/>
        <polygon points="69,85 78,100 60,100" fill="#2e8b57"/>
      `),
    },
    {
      id: 'loopy',
      view: 'puzzleView',
      category: 'loops',
      bundle: 'loopy',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/loopy.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '数回', 'zh-TW': '數回', en: 'Loopy', ja: 'ルーピー' },
      resumable: puzzleResumable('puzzle.loopy.v1', 'edges'),
      preview: () => catalogSvgPreview(`
        <path d="M20 20h80v80H20z M46.7 20v80 M73.3 20v80 M20 46.7h80 M20 73.3h80" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="2 3" fill="none"/>
        <path d="M20 20 L73.3 20 L73.3 46.7 L100 46.7 L100 100 L46.7 100 L46.7 73.3 L20 73.3 Z" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
        <text x="33.3" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
        <text x="60" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
        <text x="86.7" y="66" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
        <text x="60" y="92" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)">2</text>
        <text x="86.7" y="39" text-anchor="middle" font-size="15" font-weight="700" fill="var(--muted)">1</text>
        <g fill="var(--ink)">
          <circle cx="20" cy="20" r="3"/><circle cx="46.7" cy="20" r="3"/><circle cx="73.3" cy="20" r="3"/><circle cx="100" cy="20" r="3"/>
          <circle cx="20" cy="46.7" r="3"/><circle cx="46.7" cy="46.7" r="3"/><circle cx="73.3" cy="46.7" r="3"/><circle cx="100" cy="46.7" r="3"/>
          <circle cx="20" cy="73.3" r="3"/><circle cx="46.7" cy="73.3" r="3"/><circle cx="73.3" cy="73.3" r="3"/><circle cx="100" cy="73.3" r="3"/>
          <circle cx="20" cy="100" r="3"/><circle cx="46.7" cy="100" r="3"/><circle cx="73.3" cy="100" r="3"/><circle cx="100" cy="100" r="3"/>
        </g>
      `),
    },
    {
      id: 'bridges',
      view: 'puzzleView',
      category: 'loops',
      bundle: 'bridges',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/bridges.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '数桥', 'zh-TW': '數橋', en: 'Bridges', ja: 'ブリッジ' },
      resumable: puzzleResumable('puzzle.bridges.v1', 'bridges'),
      preview: () => catalogSvgPreview(`
        <line x1="28" y1="28" x2="92" y2="28" stroke="var(--accent)" stroke-width="2.8"/>
        <line x1="28" y1="35" x2="92" y2="35" stroke="var(--accent)" stroke-width="2.8"/>
        <line x1="28" y1="31.5" x2="28" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
        <line x1="92" y1="31.5" x2="92" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
        <line x1="28" y1="88.5" x2="92" y2="88.5" stroke="var(--accent)" stroke-width="3.2"/>
        <circle cx="28" cy="31.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
        <circle cx="92" cy="31.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
        <circle cx="28" cy="88.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
        <circle cx="92" cy="88.5" r="14.5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4"/>
        <text x="28" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">3</text>
        <text x="92" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">3</text>
        <text x="28" y="94" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">2</text>
        <text x="92" y="94" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">2</text>
      `),
    },
    {
      id: 'towers',
      view: 'puzzleView',
      category: 'numbers',
      bundle: 'towers',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/towers.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '摩天大楼', 'zh-TW': '摩天大樓', en: 'Towers', ja: 'ビルディング' },
      resumable: puzzleResumable('puzzle.towers.v1', 'values'),
      preview: () => catalogSvgPreview(`
        <g font-size="11" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">
          <text x="40" y="18">2</text><text x="60" y="18">1</text><text x="80" y="18">3</text>
          <text x="18" y="44">2</text><text x="18" y="64">3</text><text x="18" y="84">1</text>
          <text x="102" y="44">2</text><text x="102" y="84">2</text>
        </g>
        <rect x="28" y="26" width="64" height="64" rx="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <path d="M49.3 26v64M70.7 26v64M28 47.3h64M28 68.7h64" stroke="var(--line)" stroke-width="1.2"/>
        <g font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="38.7" y="42">2</text><text x="60" y="42" fill="var(--accent)">3</text><text x="81.3" y="42">1</text>
          <text x="38.7" y="63">1</text><text x="60" y="63">2</text><text x="81.3" y="63">3</text>
          <text x="38.7" y="85">3</text><text x="60" y="85">1</text><text x="81.3" y="85">2</text>
        </g>
      `),
    },
    {
      id: 'unequal',
      view: 'puzzleView',
      category: 'numbers',
      bundle: 'unequal',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/unequal.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '不等号', 'zh-TW': '不等號', en: 'Unequal', ja: '不等号パズル' },
      resumable: puzzleResumable('puzzle.unequal.v1', 'values'),
      preview: () => catalogSvgPreview(`
        <g fill="var(--surface)" stroke="var(--line)" stroke-width="1.8">
          <rect x="12" y="12" width="26" height="26" rx="5"/><rect x="47" y="12" width="26" height="26" rx="5"/><rect x="82" y="12" width="26" height="26" rx="5"/>
          <rect x="12" y="47" width="26" height="26" rx="5"/><rect x="47" y="47" width="26" height="26" rx="5"/><rect x="82" y="47" width="26" height="26" rx="5"/>
          <rect x="12" y="82" width="26" height="26" rx="5"/><rect x="47" y="82" width="26" height="26" rx="5"/><rect x="82" y="82" width="26" height="26" rx="5"/>
        </g>
        <g fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M40 21l4 4-4 4"/><path d="M79 21l-4 4 4 4"/><path d="M21 41l4 4 4-4"/><path d="M56 79l4-4 4 4"/>
        </g>
        <g font-size="14" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="25" y="30">3</text><text x="60" y="30" fill="var(--accent)">1</text><text x="95" y="30">2</text>
          <text x="60" y="65">3</text><text x="95" y="100">1</text>
        </g>
      `),
    },
    {
      id: 'unruly',
      view: 'puzzleView',
      category: 'numbers',
      bundle: 'unruly',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/unruly.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '01 填数', 'zh-TW': '01 填數', en: 'Unruly', ja: '01 パズル' },
      resumable: puzzleResumable('puzzle.unruly.v1', 'tiles'),
      preview: () => catalogSvgPreview(`
        <rect x="4" y="4" width="26" height="26" rx="6" fill="#2563eb"/><rect x="34" y="4" width="26" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/>
        <rect x="64" y="4" width="26" height="26" rx="6" fill="#2563eb"/><rect x="94" y="4" width="22" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/>
        <rect x="4" y="34" width="26" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/><rect x="34" y="34" width="26" height="26" rx="6" fill="#2563eb"/>
        <rect x="64" y="34" width="26" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/><rect x="94" y="34" width="22" height="26" rx="6" fill="#2563eb"/>
        <rect x="4" y="64" width="26" height="26" rx="6" fill="#2563eb"/><rect x="34" y="64" width="26" height="26" rx="6" fill="#2563eb"/>
        <rect x="64" y="64" width="26" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/><rect x="94" y="64" width="22" height="26" rx="6" fill="#f1efe6" stroke="var(--line)"/>
        <rect x="4" y="94" width="26" height="22" rx="6" fill="#f1efe6" stroke="var(--line)"/><rect x="34" y="94" width="26" height="22" rx="6" fill="#f1efe6" stroke="var(--line)"/>
        <rect x="64" y="94" width="26" height="22" rx="6" fill="#2563eb"/><rect x="94" y="94" width="22" height="22" rx="6" fill="#2563eb"/>
        <g font-family="system-ui,sans-serif" font-weight="800" font-size="13" text-anchor="middle">
          <text x="17" y="22" fill="#ffffff">1</text><text x="47" y="22" fill="#1e293b">0</text><text x="77" y="22" fill="#ffffff">1</text>
          <text x="17" y="52" fill="#1e293b">0</text><text x="47" y="52" fill="#ffffff">1</text><text x="77" y="52" fill="#1e293b">0</text>
          <text x="17" y="82" fill="#ffffff">1</text><text x="47" y="82" fill="#ffffff">1</text><text x="77" y="82" fill="#1e293b">0</text>
        </g>
      `),
    },
    {
      id: 'mosaic',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'mosaic',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/mosaic.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '马赛克', 'zh-TW': '馬賽克', en: 'Mosaic', ja: 'モザイク' },
      resumable: puzzleResumable('puzzle.mosaic.v1', 'marks'),
      preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="30" height="30" fill="#25323d"/><rect x="30" y="0" width="30" height="30" fill="#25323d"/>
        <rect x="0" y="30" width="30" height="30" fill="#25323d"/><rect x="60" y="30" width="30" height="30" fill="#25323d"/>
        <rect x="30" y="60" width="30" height="30" fill="#25323d"/><rect x="60" y="60" width="30" height="30" fill="#25323d"/>
        <rect x="90" y="60" width="30" height="30" fill="#25323d"/><rect x="60" y="90" width="30" height="30" fill="#25323d"/>
        <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.2"/>
        <g font-size="16" font-weight="700" text-anchor="middle" font-family="system-ui,sans-serif">
          <text x="15" y="21" fill="#f8fafc">3</text><text x="45" y="51" fill="var(--ink)">5</text>
          <text x="75" y="81" fill="#f8fafc">5</text><text x="105" y="21" fill="var(--ink)">1</text>
          <text x="15" y="111" fill="var(--ink)">1</text>
        </g>
      `),
    },
    {
      id: 'rectangles',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'rectangles',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/rectangles.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '数方', 'zh-TW': '數方', en: 'Rectangles', ja: '四角に切れ' },
      resumable: () => hasSavedProgress('puzzle.rectangles.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.rects) && g.rects.length > 0;
      }),
      preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="60" height="40" fill="rgba(59,130,246,0.22)"/>
        <rect x="60" y="0" width="60" height="80" fill="rgba(16,185,129,0.22)"/>
        <rect x="0" y="40" width="60" height="80" fill="rgba(245,158,11,0.24)"/>
        <rect x="60" y="80" width="60" height="40" fill="rgba(168,85,247,0.22)"/>
        <path d="M30 0v120M60 0v120M90 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1"/>
        <path d="M60 0v120M0 40h60M60 80h60" stroke="var(--ink)" stroke-width="2.6"/>
        <g font-size="16" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="15" y="26">2</text><text x="105" y="66">4</text><text x="45" y="106">4</text><text x="75" y="106">2</text>
        </g>
      `),
    },
    {
      id: 'pearl',
      view: 'puzzleView',
      category: 'loops',
      bundle: 'pearl',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/pearl.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '珍珠', 'zh-TW': '珍珠', en: 'Pearl', ja: 'パール' },
      resumable: puzzleResumable('puzzle.pearl.v1', 'edges'),
      preview: () => catalogSvgPreview(`
        <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1"/>
        <path d="M15 15 L105 15 L105 105 L45 105 L45 75 L15 75 Z" fill="none" stroke="var(--accent)" stroke-width="4.5" stroke-linejoin="round"/>
        <circle cx="15" cy="15" r="8.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
        <circle cx="105" cy="105" r="8.5" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
        <circle cx="60" cy="15" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
        <circle cx="105" cy="60" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
        <circle cx="15" cy="45" r="8.5" fill="#ffffff" stroke="#1e293b" stroke-width="2.2"/>
      `),
    },
    {
      id: 'islands',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'islands',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/islands.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '数墙', 'zh-TW': '數牆', en: 'Islands', ja: 'ぬりかべ' },
      resumable: puzzleResumable('puzzle.islands.v1', 'marks'),
      preview: () => catalogSvgPreview(`
        <rect x="30" y="0" width="30" height="30" fill="#25323d"/>
        <rect x="0" y="30" width="30" height="30" fill="#25323d"/><rect x="30" y="30" width="30" height="30" fill="#25323d"/><rect x="60" y="30" width="30" height="30" fill="#25323d"/>
        <rect x="60" y="60" width="30" height="30" fill="#25323d"/><rect x="90" y="60" width="30" height="30" fill="#25323d"/>
        <rect x="30" y="90" width="30" height="30" fill="#25323d"/><rect x="60" y="90" width="30" height="30" fill="#25323d"/>
        <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.2"/>
        <g font-size="16" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="15" y="21">1</text><text x="75" y="21">3</text><text x="15" y="81">3</text><text x="105" y="111">1</text>
        </g>
        <circle cx="105" cy="15" r="3.5" fill="var(--accent)"/><circle cx="105" cy="45" r="3.5" fill="var(--accent)"/>
        <circle cx="45" cy="75" r="3.5" fill="var(--accent)"/><circle cx="15" cy="105" r="3.5" fill="var(--accent)"/>
      `),
    },
    {
      id: 'singles',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'singles',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/singles.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '数壹', 'zh-TW': '數壹', en: 'Singles', ja: 'ひとりにしてくれ' },
      resumable: puzzleResumable('puzzle.singles.v1', 'marks'),
      preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="30" height="30" fill="#25323d"/><rect x="60" y="30" width="30" height="30" fill="#25323d"/>
        <rect x="30" y="90" width="30" height="30" fill="#25323d"/><rect x="90" y="60" width="30" height="30" fill="#25323d"/>
        <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.2"/>
        <circle cx="45" cy="15" r="10" fill="none" stroke="var(--accent)" stroke-width="2"/>
        <circle cx="15" cy="45" r="10" fill="none" stroke="var(--accent)" stroke-width="2"/>
        <g font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="45" y="21">2</text><text x="75" y="21">3</text><text x="105" y="21">1</text>
          <text x="15" y="51">3</text><text x="45" y="51">1</text><text x="105" y="51">4</text>
          <text x="15" y="81">1</text><text x="45" y="81">4</text><text x="75" y="81">2</text>
          <text x="15" y="111">4</text><text x="75" y="111">1</text><text x="105" y="111">2</text>
        </g>
      `),
    },
    {
      id: 'dominosa',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'dominosa',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/dominosa.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '多米诺', 'zh-TW': '多米諾', en: 'Dominosa', ja: 'ドミノ分割' },
      resumable: () => hasSavedProgress('puzzle.dominosa.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.partner) && g.partner.some(v => typeof v === 'number' && v >= 0);
      }),
      preview: () => catalogSvgPreview(`
        <rect x="6" y="10" width="50" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
        <rect x="64" y="10" width="50" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
        <rect x="6" y="46" width="28" height="64" rx="6" fill="var(--match)" stroke="var(--ink)" stroke-width="2"/>
        <rect x="42" y="46" width="72" height="28" rx="6" fill="var(--wash)" stroke="var(--accent)" stroke-width="2.2"/>
        <rect x="42" y="82" width="72" height="28" rx="6" fill="var(--match)" stroke="var(--ink)" stroke-width="2"/>
        <g font-size="14" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="19" y="29">0</text><text x="43" y="29">1</text><text x="77" y="29">2</text><text x="101" y="29">2</text>
          <text x="20" y="65">1</text><text x="20" y="99">3</text>
          <text x="60" y="65">0</text><text x="96" y="65">3</text>
          <text x="60" y="101">2</text><text x="96" y="101">1</text>
        </g>
      `),
    },
    {
      id: 'flip',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'flip',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/flip.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '翻转熄灯', 'zh-TW': '翻轉熄燈', en: 'Flip', ja: 'フリップ' },
      resumable: () => hasSavedProgress('puzzle.flip.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.history) && g.history.length > 0;
      }),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="45" y="8" width="30" height="30" rx="6" fill="#25323d"/><rect x="82" y="8" width="30" height="30" rx="6" fill="#f5b82e"/>
        <rect x="8" y="45" width="30" height="30" rx="6" fill="#25323d"/><rect x="45" y="45" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="82" y="45" width="30" height="30" rx="6" fill="#25323d"/>
        <rect x="8" y="82" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="45" y="82" width="30" height="30" rx="6" fill="#f5b82e"/><rect x="82" y="82" width="30" height="30" rx="6" fill="#25323d"/>
      `),
    },
    {
      id: 'stars',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'stars',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/stars.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '星辰战', 'zh-TW': '星辰戰', en: 'Stars', ja: 'スターバトル' },
      resumable: puzzleResumable('puzzle.stars.v1', 'marks'),
      preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="60" height="40" fill="rgba(59,130,246,0.28)"/>
        <rect x="60" y="0" width="60" height="60" fill="rgba(16,185,129,0.26)"/>
        <rect x="0" y="40" width="60" height="80" fill="rgba(245,158,11,0.24)"/>
        <rect x="60" y="60" width="60" height="60" fill="rgba(168,85,247,0.26)"/>
        <path d="M60 0v120M0 40h60M60 60h60" stroke="var(--ink)" stroke-width="2.6"/>
        <polygon points="24,10 27,17 34,17 28,22 30,29 24,25 18,29 20,22 14,17 21,17" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
        <polygon points="90,20 93,27 100,27 94,32 96,39 90,35 84,39 86,32 80,27 87,27" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
        <polygon points="36,75 39,82 46,82 40,87 42,94 36,90 30,94 32,87 26,82 33,82" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
        <polygon points="90,82 93,89 100,89 94,94 96,101 90,97 84,101 86,94 80,89 87,89" fill="#f5b82e" stroke="#b45309" stroke-width="1.2"/>
      `),
    },
    {
      id: 'galaxies',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'galaxies',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/galaxies.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '对称星系', 'zh-TW': '對稱星系', en: 'Galaxies', ja: '天体ショー' },
      resumable: () => hasSavedProgress('puzzle.galaxies.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.edges) && g.edges.some(Boolean);
      }),
      preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="60" height="60" fill="var(--wash)" opacity="0.7"/>
        <rect x="60" y="60" width="60" height="60" fill="var(--wash)" opacity="0.7"/>
        <rect x="60" y="0" width="60" height="60" fill="var(--match)" opacity="0.5"/>
        <rect x="0" y="60" width="60" height="60" fill="var(--match)" opacity="0.5"/>
        <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1"/>
        <path d="M60 0v120M0 60h120" stroke="var(--ink)" stroke-width="3"/>
        <circle cx="30" cy="30" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
        <circle cx="90" cy="30" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
        <circle cx="30" cy="90" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
        <circle cx="90" cy="90" r="6.5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.4"/>
      `),
    },
    {
      id: 'signpost',
      view: 'puzzleView',
      category: 'loops',
      bundle: 'signpost',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/signpost.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '路标连号', 'zh-TW': '路標連號', en: 'Signpost', ja: 'サインポスト' },
      resumable: () => hasSavedProgress('puzzle.signpost.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.next) && g.next.some(v => typeof v === 'number' && v >= 0);
      }),
      preview: () => catalogSvgPreview(`
        <rect x="0" y="0" width="40" height="40" fill="var(--wash)" opacity="0.8"/>
        <rect x="40" y="0" width="40" height="40" fill="var(--wash)" opacity="0.6"/>
        <rect x="80" y="40" width="40" height="40" fill="var(--wash)" opacity="0.6"/>
        <rect x="80" y="80" width="40" height="40" fill="rgba(245,184,46,0.28)"/>
        <path d="M40 0v120M80 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1.2"/>
        <g font-size="14" font-weight="800" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="10" y="20">1</text><text x="50" y="20">2</text><text x="90" y="102">9</text>
        </g>
        <g stroke="var(--accent)" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 30h14m-4-4 4 4-4 4"/>
          <path d="M58 26l10 10m-5 0h5v-5"/>
          <path d="M98 60v12m-4-4 4 4 4-4"/>
        </g>
      `),
    },
    {
      id: 'net',
      view: 'puzzleView',
      category: 'loops',
      bundle: 'net',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/net.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '旋转管网', 'zh-TW': '旋轉管網', en: 'Net', ja: 'ネットワーク' },
      resumable: () => hasSavedProgress('puzzle.net.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.history) && g.history.length > 0;
      }),
      preview: () => catalogSvgPreview(`
        <path d="M40 0v120M80 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1"/>
        <g stroke="var(--accent)" stroke-width="5" stroke-linecap="round" fill="none">
          <path d="M60 60V20M60 60h40M60 60H20M60 60v40"/>
          <path d="M20 60V20M100 60v40"/>
        </g>
        <rect x="50" y="50" width="20" height="20" rx="5" fill="#f59e0b" stroke="#b45309" stroke-width="1.5"/>
        <circle cx="20" cy="20" r="7" fill="var(--accent)"/>
        <circle cx="60" cy="20" r="7" fill="var(--accent)"/>
        <circle cx="60" cy="100" r="7" fill="var(--accent)"/>
        <circle cx="100" cy="100" r="7" fill="var(--accent)"/>
      `),
    },
    {
      id: 'tracks',
      view: 'puzzleView',
      category: 'loops',
      bundle: 'tracks',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/tracks.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '铁轨连线', 'zh-TW': '鐵軌連線', en: 'Tracks', ja: '線路パズル' },
      resumable: () => hasSavedProgress('puzzle.tracks.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.edges) && g.edges.some(v => v === 1 || v === 2);
      }),
      preview: () => catalogSvgPreview(`
        <path d="M20 20h80v80H20z M47 20v80M73 20v80M20 47h80M20 73h80" stroke="var(--line)" stroke-width="1.2" fill="none"/>
        <path d="M6 33 H60 V60 H87 V87 H114" fill="none" stroke="var(--accent)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
        <g font-size="11" font-weight="800" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
          <text x="12" y="24">A</text><text x="108" y="102">B</text>
        </g>
        <g font-size="11" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">
          <text x="33" y="14">1</text><text x="60" y="14">2</text><text x="87" y="14">2</text>
          <text x="110" y="37">2</text><text x="110" y="64">2</text><text x="110" y="90">1</text>
        </g>
      `),
    },
    {
      id: 'magnets',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'magnets',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/magnets.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '正负磁铁', 'zh-TW': '正負磁鐵', en: 'Magnets', ja: 'マグネット' },
      resumable: () => hasSavedProgress('puzzle.magnets.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.states) && g.states.some(v => v !== 0);
      }),
      preview: () => catalogSvgPreview(`
        <rect x="12" y="18" width="44" height="24" rx="5" fill="#ef4444" opacity="0.85"/>
        <rect x="56" y="18" width="44" height="24" rx="5" fill="#3b82f6" opacity="0.85"/>
        <rect x="12" y="48" width="44" height="24" rx="5" fill="#3b82f6" opacity="0.85"/>
        <rect x="56" y="48" width="44" height="24" rx="5" fill="#ef4444" opacity="0.85"/>
        <rect x="12" y="78" width="88" height="24" rx="5" fill="var(--key)" stroke="var(--line)" stroke-width="1.5"/>
        <g font-size="16" font-weight="800" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif">
          <text x="34" y="35">+</text><text x="78" y="35">−</text>
          <text x="34" y="65">−</text><text x="78" y="65">+</text>
        </g>
        <text x="56" y="95" font-size="13" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">×</text>
      `),
    },
    {
      id: 'range',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'range',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/range.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '十字视野', 'zh-TW': '十字視野', en: 'Range', ja: 'くろます' },
      resumable: () => hasSavedProgress('puzzle.range.v1', raw => Array.isArray(raw.marks) && raw.marks.some(v => v !== 0)),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)"/>
        <g stroke="var(--line)" stroke-width="1.5">
          <line x1="34" y1="8" x2="34" y2="112"/><line x1="60" y1="8" x2="60" y2="112"/><line x1="86" y1="8" x2="86" y2="112"/>
          <line x1="8" y1="34" x2="112" y2="34"/><line x1="8" y1="60" x2="112" y2="60"/><line x1="8" y1="86" x2="112" y2="86"/>
        </g>
        <rect x="35" y="9" width="24" height="24" rx="3" fill="#25323d"/>
        <rect x="87" y="35" width="24" height="24" rx="3" fill="#25323d"/>
        <rect x="9" y="61" width="24" height="24" rx="3" fill="#25323d"/>
        <rect x="61" y="87" width="24" height="24" rx="3" fill="#25323d"/>
        <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
          <text x="21" y="26">2</text><text x="73" y="52">4</text><text x="47" y="78">5</text><text x="99" y="104">2</text>
        </g>
      `),
    },
    {
      id: 'filling',
      view: 'puzzleView',
      category: 'numbers',
      bundle: 'filling',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/filling.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '连块填数', 'zh-TW': '連塊填數', en: 'Filling', ja: 'フィルオミノ' },
      resumable: () => hasSavedProgress('puzzle.filling.v1', raw => Array.isArray(raw.values) && raw.values.some(v => typeof v === 'number' && v > 0)),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)"/>
        <rect x="9" y="9" width="50" height="50" fill="rgba(59,130,246,0.18)"/>
        <rect x="61" y="9" width="50" height="24" fill="rgba(245,158,11,0.2)"/>
        <rect x="61" y="35" width="50" height="50" fill="rgba(16,185,129,0.18)"/>
        <rect x="9" y="61" width="50" height="50" fill="rgba(139,92,246,0.18)"/>
        <g stroke="var(--line)" stroke-width="1.2">
          <line x1="34" y1="8" x2="34" y2="112"/><line x1="86" y1="8" x2="86" y2="112"/>
          <line x1="8" y1="34" x2="112" y2="34"/><line x1="8" y1="86" x2="112" y2="86"/>
        </g>
        <g stroke="var(--ink)" stroke-width="2.4" fill="none">
          <line x1="60" y1="8" x2="60" y2="112"/><line x1="8" y1="60" x2="60" y2="60"/>
          <line x1="60" y1="34" x2="112" y2="34"/><line x1="60" y1="86" x2="112" y2="86"/>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
          <text x="21" y="26">4</text><text x="47" y="52">4</text><text x="73" y="26">2</text><text x="99" y="26">2</text>
          <text x="21" y="104">4</text><text x="73" y="78">4</text><text x="73" y="104">2</text>
        </g>
      `),
    },
    {
      id: 'undead',
      view: 'puzzleView',
      category: 'mines',
      bundle: 'undead',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/undead.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '镜中幽灵', 'zh-TW': '鏡中幽靈', en: 'Undead', ja: 'アンデッド' },
      resumable: () => hasSavedProgress('puzzle.undead.v1', raw => Array.isArray(raw.values) && raw.values.some(v => typeof v === 'number' && v > 0)),
      preview: () => catalogSvgPreview(`
        <rect x="20" y="20" width="80" height="80" rx="8" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
        <g stroke="var(--line)" stroke-width="1.2">
          <line x1="47" y1="20" x2="47" y2="100"/><line x1="73" y1="20" x2="73" y2="100"/>
          <line x1="20" y1="47" x2="100" y2="47"/><line x1="20" y1="73" x2="100" y2="73"/>
        </g>
        <g stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round">
          <line x1="25" y1="42" x2="42" y2="25"/>
          <line x1="78" y1="52" x2="95" y2="69"/>
          <line x1="52" y1="95" x2="69" y2="78"/>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="800" font-size="14" text-anchor="middle">
          <text x="60" y="38" fill="#a78bfa">G</text><text x="33" y="65" fill="#f43f5e">V</text><text x="87" y="92" fill="#10b981">Z</text>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="700" font-size="11" text-anchor="middle" fill="var(--muted)">
          <text x="33" y="15">2</text><text x="60" y="15">1</text><text x="87" y="15">1</text>
          <text x="12" y="37">1</text><text x="12" y="64">2</text><text x="12" y="90">1</text>
          <text x="108" y="37">2</text><text x="108" y="64">1</text><text x="108" y="90">2</text>
        </g>
      `),
    },
    {
      id: 'palisade',
      view: 'puzzleView',
      category: 'loops',
      bundle: 'palisade',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/palisade.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '等分栅栏', 'zh-TW': '等分柵欄', en: 'Palisade', ja: 'パリセード' },
      resumable: () => hasSavedProgress('puzzle.palisade.v1', raw => Array.isArray(raw.marks) && raw.marks.some(v => v !== 0)),
      preview: () => catalogSvgPreview(`
        <rect x="10" y="10" width="100" height="100" rx="8" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.6"/>
        <g stroke="var(--line)" stroke-width="1.2">
          <line x1="35" y1="10" x2="35" y2="110"/><line x1="60" y1="10" x2="60" y2="110"/><line x1="85" y1="10" x2="85" y2="110"/>
          <line x1="10" y1="35" x2="110" y2="35"/><line x1="10" y1="60" x2="110" y2="60"/><line x1="10" y1="85" x2="110" y2="85"/>
        </g>
        <path d="M60 10V60H10 M60 60H110 M60 60V110" fill="none" stroke="var(--accent)" stroke-width="3.6" stroke-linecap="round"/>
        <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
          <text x="22" y="28">2</text><text x="97" y="53">2</text><text x="47" y="78">2</text><text x="72" y="103">2</text>
        </g>
      `),
    },
    {
      id: 'untangle',
      view: 'puzzleView',
      category: 'loops',
      bundle: 'untangle',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/untangle.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '解开缠结', 'zh-TW': '解開纏結', en: 'Untangle', ja: 'アントングル' },
      resumable: () => hasSavedProgress('puzzle.untangle.v1', raw => Array.isArray(raw.points) && raw.points.length > 0),
      preview: () => catalogSvgPreview(`
        <g stroke="var(--accent)" stroke-width="2.4" fill="none">
          <line x1="60" y1="18" x2="22" y2="52"/><line x1="60" y1="18" x2="98" y2="52"/><line x1="60" y1="18" x2="60" y2="62"/>
          <line x1="22" y1="52" x2="60" y2="62"/><line x1="98" y1="52" x2="60" y2="62"/>
          <line x1="22" y1="52" x2="36" y2="98"/><line x1="98" y1="52" x2="84" y2="98"/>
          <line x1="60" y1="62" x2="36" y2="98"/><line x1="60" y1="62" x2="84" y2="98"/><line x1="36" y1="98" x2="84" y2="98"/>
        </g>
        <g fill="var(--surface)" stroke="var(--ink)" stroke-width="2.4">
          <circle cx="60" cy="18" r="7"/><circle cx="22" cy="52" r="7"/><circle cx="98" cy="52" r="7"/>
          <circle cx="60" cy="62" r="7" fill="var(--accent)"/><circle cx="36" cy="98" r="7"/><circle cx="84" cy="98" r="7"/>
        </g>
      `),
    },
    {
      id: 'crosssums',
      view: 'puzzleView',
      category: 'numbers',
      bundle: 'crosssums',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/crosssums.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '数和', 'zh-TW': '數和', en: 'Cross Sums', ja: 'カックロ' },
      resumable: () => hasSavedProgress('puzzle.crosssums.v1', raw => Array.isArray(raw.values) && raw.values.some(v => typeof v === 'number' && v > 0)),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="8" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <rect x="8" y="8" width="104" height="35" fill="#25323d"/><rect x="8" y="8" width="35" height="104" fill="#25323d"/>
        <g stroke="var(--line)" stroke-width="1.2">
          <line x1="43" y1="8" x2="43" y2="112"/><line x1="77" y1="8" x2="77" y2="112"/>
          <line x1="8" y1="43" x2="112" y2="43"/><line x1="8" y1="77" x2="112" y2="77"/>
        </g>
        <g stroke="rgba(255,255,255,0.4)" stroke-width="1">
          <line x1="43" y1="8" x2="77" y2="43"/><line x1="77" y1="8" x2="112" y2="43"/>
          <line x1="8" y1="43" x2="43" y2="77"/><line x1="8" y1="77" x2="43" y2="112"/>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="700" font-size="11" fill="#f8fafc" text-anchor="middle">
          <text x="54" y="36">4</text><text x="88" y="36">6</text><text x="33" y="56">3</text><text x="33" y="90">7</text>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="700" font-size="18" fill="var(--ink)" text-anchor="middle">
          <text x="60" y="66">1</text><text x="95" y="66" fill="var(--accent)">2</text><text x="60" y="100">3</text><text x="95" y="100">4</text>
        </g>
      `),
    },
    {
      id: 'map',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'map',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/map.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '四色地图', 'zh-TW': '四色地圖', en: 'Map', ja: '四色マップ' },
      resumable: () => hasSavedProgress('puzzle.map.v1', raw => Array.isArray(raw.colors) && raw.colors.some(v => typeof v === 'number' && v > 0)),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="52" height="44" rx="4" fill="#ef4444" opacity="0.82"/>
        <rect x="60" y="8" width="52" height="60" rx="4" fill="#3b82f6" opacity="0.82"/>
        <rect x="8" y="52" width="52" height="60" rx="4" fill="#10b981" opacity="0.82"/>
        <rect x="60" y="68" width="52" height="44" rx="4" fill="#f59e0b" opacity="0.85"/>
        <path d="M60 8v104M8 52h52M60 68h52" stroke="var(--ink)" stroke-width="2.6"/>
        <rect x="8" y="8" width="104" height="104" rx="6" fill="none" stroke="var(--ink)" stroke-width="2.6"/>
        <circle cx="34" cy="30" r="4" fill="#ffffff"/><circle cx="86" cy="90" r="4" fill="#ffffff"/>
      `),
    },
    {
      id: 'flood',
      view: 'puzzleView',
      category: 'shading',
      bundle: 'flood',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/flood.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '色彩泛滥', 'zh-TW': '色彩泛濫', en: 'Flood', ja: 'フラッド' },
      resumable: () => hasSavedProgress('puzzle.flood.v1', raw => Array.isArray(raw.history) && raw.history.length > 0),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="52" height="52" rx="4" fill="#3b82f6"/>
        <rect x="60" y="8" width="26" height="26" fill="#3b82f6"/><rect x="86" y="8" width="26" height="26" fill="#ef4444"/>
        <rect x="60" y="34" width="26" height="26" fill="#f59e0b"/><rect x="86" y="34" width="26" height="26" fill="#10b981"/>
        <rect x="8" y="60" width="26" height="26" fill="#3b82f6"/><rect x="34" y="60" width="26" height="26" fill="#10b981"/>
        <rect x="60" y="60" width="26" height="26" fill="#8b5cf6"/><rect x="86" y="60" width="26" height="26" fill="#f59e0b"/>
        <rect x="8" y="86" width="26" height="26" fill="#ef4444"/><rect x="34" y="86" width="26" height="26" fill="#8b5cf6"/>
        <rect x="60" y="86" width="26" height="26" fill="#ec4899"/><rect x="86" y="86" width="26" height="26" fill="#ef4444"/>
        <rect x="8" y="8" width="104" height="104" rx="8" fill="none" stroke="var(--ink)" stroke-width="2.4"/>
      `),
    },
    {
      id: 'fifteen',
      view: 'puzzleView',
      category: 'numbers',
      bundle: 'fifteen',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/fifteen.js'],
      styles: ['static/styles/puzzles.css'],
      titles: { 'zh-CN': '十五数码', 'zh-TW': '十五數碼', en: 'Fifteen', ja: '15 パズル' },
      resumable: () => hasSavedProgress('puzzle.fifteen.v1', raw => Array.isArray(raw.board) && raw.board.length > 0),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--key)"/>
        <g fill="var(--surface)" stroke="var(--line)" stroke-width="1.4">
          <rect x="13" y="13" width="29" height="29" rx="5"/><rect x="45.5" y="13" width="29" height="29" rx="5"/><rect x="78" y="13" width="29" height="29" rx="5"/>
          <rect x="13" y="45.5" width="29" height="29" rx="5"/><rect x="45.5" y="45.5" width="29" height="29" rx="5"/><rect x="78" y="45.5" width="29" height="29" rx="5"/>
          <rect x="13" y="78" width="29" height="29" rx="5"/><rect x="45.5" y="78" width="29" height="29" rx="5"/>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="800" font-size="14" text-anchor="middle" fill="var(--ink)">
          <text x="27.5" y="33">1</text><text x="60" y="33">2</text><text x="92.5" y="33">3</text>
          <text x="27.5" y="65.5">4</text><text x="60" y="65.5">5</text><text x="92.5" y="65.5">6</text>
          <text x="27.5" y="98">7</text><text x="60" y="98" fill="var(--accent)">8</text>
        </g>
      `),
    },
    {
      id: 'clues',
      view: 'cluesView',
      category: 'deduction',
      bundle: 'clues',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/clues.js'],
      styles: ['static/styles/puzzles.css', 'static/styles/clues.css'],
      titles: { 'zh-CN': '证词推理', 'zh-TW': '證詞推理', en: 'Clues', ja: '証言ロジック' },
      resumable: () => hasSavedProgress('puzzle.clues.v1', raw => Array.isArray(raw.revealed) && raw.revealed.filter(Boolean).length > 1),
      preview: () => catalogSvgPreview(`
        <rect x="8" y="8" width="48" height="48" rx="8" fill="rgba(16,185,129,0.2)" stroke="#10b981" stroke-width="2"/>
        <rect x="64" y="8" width="48" height="48" rx="8" fill="rgba(239,68,68,0.2)" stroke="#ef4444" stroke-width="2"/>
        <rect x="8" y="64" width="48" height="48" rx="8" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <rect x="64" y="64" width="48" height="48" rx="8" fill="rgba(16,185,129,0.2)" stroke="#10b981" stroke-width="2"/>
        <g fill="var(--ink)" opacity="0.75">
          <rect x="16" y="20" width="24" height="4" rx="2"/><rect x="16" y="30" width="32" height="3" rx="1.5"/><rect x="16" y="38" width="20" height="3" rx="1.5"/>
          <rect x="72" y="20" width="24" height="4" rx="2"/><rect x="72" y="30" width="32" height="3" rx="1.5"/><rect x="72" y="38" width="26" height="3" rx="1.5"/>
          <rect x="72" y="76" width="24" height="4" rx="2"/><rect x="72" y="86" width="30" height="3" rx="1.5"/>
        </g>
        <text x="32" y="96" font-family="system-ui,sans-serif" font-weight="800" font-size="22" text-anchor="middle" fill="var(--accent)">?</text>
      `),
    },
    {
      id: 'knights',
      view: 'knightsView',
      category: 'deduction',
      bundle: 'knights',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/knights.js'],
      styles: ['static/styles/puzzles.css', 'static/styles/clues.css', 'static/styles/knights.css'],
      titles: { 'zh-CN': '骑士与无赖', 'zh-TW': '騎士與無賴', en: 'Knights & Knaves', ja: '騎士と悪党' },
      resumable: () => hasSavedProgress('puzzle.knights.v1', raw => Array.isArray(raw.guesses) && raw.guesses.some(v => v !== 0)),
      preview: () => catalogSvgPreview(`
        <rect x="10" y="14" width="100" height="42" rx="9" fill="rgba(59,130,246,0.18)" stroke="#3b82f6" stroke-width="2"/>
        <rect x="10" y="64" width="100" height="42" rx="9" fill="rgba(239,68,68,0.18)" stroke="#ef4444" stroke-width="2"/>
        <circle cx="28" cy="35" r="10" fill="#3b82f6"/>
        <text x="28" y="39" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">T</text>
        <rect x="46" y="28" width="52" height="5" rx="2.5" fill="var(--ink)" opacity="0.75"/>
        <rect x="46" y="38" width="36" height="4" rx="2" fill="var(--muted)" opacity="0.65"/>
        <circle cx="28" cy="85" r="10" fill="#ef4444"/>
        <text x="28" y="89" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">F</text>
        <rect x="46" y="78" width="52" height="5" rx="2.5" fill="var(--ink)" opacity="0.75"/>
        <rect x="46" y="88" width="42" height="4" rx="2" fill="var(--muted)" opacity="0.65"/>
      `),
    },
    {
      id: 'zebra',
      view: 'zebraView',
      category: 'deduction',
      bundle: 'zebra',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/zebra.js'],
      styles: ['static/styles/puzzles.css', 'static/styles/clues.css', 'static/styles/zebra.css'],
      titles: { 'zh-CN': '斑马逻辑表', 'zh-TW': '斑馬邏輯表', en: 'Logic Grid', ja: 'ゼブラパズル' },
      resumable: () => hasSavedProgress('puzzle.zebra.v1', raw => Array.isArray(raw.grid) && raw.grid.some(r => Array.isArray(r) && r.some(v => v !== 0))),
      preview: () => catalogSvgPreview(`
        <rect x="10" y="10" width="100" height="100" rx="9" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <rect x="10" y="10" width="100" height="24" fill="var(--key)"/>
        <rect x="10" y="10" width="26" height="100" fill="var(--key)"/>
        <g stroke="var(--line)" stroke-width="1.4">
          <line x1="36" y1="10" x2="36" y2="110"/><line x1="61" y1="10" x2="61" y2="110"/><line x1="86" y1="10" x2="86" y2="110"/>
          <line x1="10" y1="34" x2="110" y2="34"/><line x1="10" y1="59" x2="110" y2="59"/><line x1="10" y1="84" x2="110" y2="84"/>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="800" font-size="14" text-anchor="middle">
          <text x="48" y="52" fill="#10b981">✓</text><text x="73" y="52" fill="var(--muted)">×</text><text x="98" y="52" fill="var(--muted)">×</text>
          <text x="48" y="77" fill="var(--muted)">×</text><text x="73" y="77" fill="var(--muted)">×</text><text x="98" y="77" fill="#10b981">✓</text>
          <text x="48" y="102" fill="var(--muted)">×</text><text x="73" y="102" fill="#10b981">✓</text><text x="98" y="102" fill="var(--muted)">×</text>
        </g>
      `),
    },
    {
      id: 'cryptarithm',
      view: 'cryptarithmView',
      category: 'deduction',
      bundle: 'cryptarithm',
      scripts: ['dist/games/puzzles-kit.js', 'dist/games/cryptarithm.js'],
      styles: ['static/styles/puzzles.css', 'static/styles/clues.css', 'static/styles/cryptarithm.css'],
      titles: { 'zh-CN': '字母算式', 'zh-TW': '字母算式', en: 'Cryptarithm', ja: '覆面算' },
      resumable: () => hasSavedProgress('puzzle.cryptarithm.v1', raw => isObject(raw.mapping) && Object.keys(raw.mapping).length > 0),
      preview: () => catalogSvgPreview(`
        <rect x="10" y="10" width="100" height="100" rx="10" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <g font-family="ui-monospace,monospace" font-weight="800" font-size="16" text-anchor="end">
          <text x="98" y="39" fill="var(--ink)">SEND</text>
          <text x="98" y="62" fill="var(--accent)">+MORE</text>
          <line x1="22" y1="71" x2="100" y2="71" stroke="var(--ink)" stroke-width="2.4"/>
          <text x="98" y="94" fill="var(--ink)">MONEY</text>
        </g>
      `),
    },
    ...cubeEntries,
  ];
}
