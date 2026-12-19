type GameCategory = 'numbers' | 'mines' | 'cube' | 'shading' | 'loops' | 'deduction';
type CategoryFilter = 'all' | GameCategory;

const GAME_CATEGORIES: readonly CategoryFilter[] = ['all', 'numbers', 'mines', 'cube', 'shading', 'loops', 'deduction'];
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
  const raw = read(key);
  if (!isObject(raw)) return false;
  // A lazy game can tell the lobby whether its board is in progress without
  // loading its generator. Older saves still use the format-specific check.
  return typeof raw.resumable === 'boolean' ? raw.resumable : check(raw);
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

function cubeOrder() {
  const saved = read('cube.order');
  const n = isObject(saved) && typeof saved.n === 'number' ? saved.n : 3;
  return { n, arrows: isObject(saved) && saved.arrows === true };
}

// Adapter IDs double as save keys. Sizes start at 2. The two- and four-layer
// Square-1 adapters retain their original IDs, distinct from the Square-2 series.
const cubeVariants = {
  sq0: { key: 'cube.sq0Layers', ids: ['sq0_2', 'sq0_3', 'sq0_4', 'sq0_5', 'sq0_6'] },
  sq1: { key: 'cube.sq1Layers', ids: ['sq2', 'sq1', 'sq4', 'sq1_5', 'sq1_6'] },
  sq2: { key: 'cube.sq2Layers', ids: ['sq2_2', 'sq2_3', 'sq2_4', 'sq2_5', 'sq2_6'] },
  ssq: { key: 'cube.ssqLayers', ids: ['ssq_2', 'ssq_3', 'ssq_4', 'ssq_5', 'ssq_6'] },
  pyraminx: { key: 'cube.pyraOrder', ids: ['pyra2', 'pyraminx', 'pyra4', 'pyra5'] },
  mastermorphix: { key: 'cube.morphOrder', ids: ['morph2', 'mastermorphix', 'morph4', 'morph5'] },
} as const satisfies Partial<Record<CubeId, { key: string; ids: readonly Twisty.PuzzleId[] }>>;

function hasCubeVariants(id: CubeId): id is keyof typeof cubeVariants {
  return id in cubeVariants;
}

function cubePuzzleId(id: Exclude<CubeId, 'cube'>): Twisty.PuzzleId {
  if (!hasCubeVariants(id)) return id;
  const { key, ids } = cubeVariants[id];
  const size = read(key);
  const selected = typeof size === 'number' ? ids[size - 2] : undefined;
  return selected ?? ids[id === 'ssq' ? 0 : 1];
}

function cubeSlot(id: 'cube' | Twisty.PuzzleId, order?: ReturnType<typeof cubeOrder>): string {
  if (id !== 'cube') return id + '.v1';
  const { n, arrows } = order ?? cubeOrder();
  return 'cube.v2.' + n + (arrows ? '.arrows' : '.plain');
}

function cubeEntrySlot(id: CubeId): string {
  return cubeSlot(id === 'cube' ? id : cubePuzzleId(id));
}

const cubeEntries = (Object.keys(cubeTitles) as CubeId[]).map(id => ({
  id, view: 'cube', category: 'cube', bundle: 'cube',
  scripts: ['dist/vendor/three.min.js', 'dist/games/cube.js'],
  styles: ['static/styles/cube.css'],
  titles: cubeTitles[id],
  resumable: () => hasSavedProgress(cubeEntrySlot(id), raw => raw.playing === true),
  preview: () => svgPreviewById(id),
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
      resumable: sudokuResumable('sudoku.v2'),
      preview: () => svgPreviewById('sudoku'),
    },
    {
      id: 'jigsaw',
      view: 'sudoku',
      category: 'numbers',
      bundle: 'sudoku',
      scripts: ['dist/games/sudoku.js'],
      styles: [],
      titles: { 'zh-CN': '异形数独', 'zh-TW': '異形數獨', en: 'Jigsaw Sudoku', ja: 'ジグソー数独' },
      resumable: sudokuResumable('jigsaw.v2'),
      preview: () => svgPreviewById('jigsaw'),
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
      preview: () => svgPreviewById('calcudoku'),
    },
    {
      id: 'mines',
      view: 'mines',
      category: 'mines',
      bundle: 'mines',
      scripts: ['dist/games/mines.js'],
      styles: ['static/styles/mines.css'],
      titles: { 'zh-CN': '经典扫雷', 'zh-TW': '經典踩地雷', en: 'Classic Minesweeper', ja: 'マインスイーパー' },
      resumable: () => hasSavedProgress('mines.v1', raw => {
        const g = raw.game;
        return isObject(g) && Array.isArray(g.open) && Array.isArray(g.flags) &&
          (g.open.length > 0 || g.flags.length > 0);
      }),
      preview: () => svgPreviewById('mines'),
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
      preview: () => svgPreviewById('hexcells'),
    },
    {
      id: 'nonogram',
      view: 'nonogram',
      category: 'shading',
      bundle: 'nonogram',
      scripts: ['dist/games/nonogram.js'],
      styles: ['static/styles/nonogram.css'],
      titles: { 'zh-CN': '黑白数织', 'zh-TW': '黑白數織', en: 'Nonogram', ja: 'ノノグラム' },
      resumable: puzzleResumable('nonogram.mono.v1', 'cells'),
      preview: () => svgPreviewById('nonogram'),
    },
    {
      id: 'nonogram-color',
      view: 'nonogram',
      category: 'shading',
      bundle: 'nonogram',
      scripts: ['dist/games/nonogram.js'],
      styles: ['static/styles/nonogram.css'],
      titles: { 'zh-CN': '彩色数织', 'zh-TW': '彩色數織', en: 'Color Nonogram', ja: 'カラーノノグラム' },
      resumable: puzzleResumable('nonogram.color.v1', 'cells'),
      preview: () => svgPreviewById('nonogram-color'),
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
      preview: () => svgPreviewById('lightup'),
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
      preview: () => svgPreviewById('tents'),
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
      preview: () => svgPreviewById('loopy'),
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
      preview: () => svgPreviewById('bridges'),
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
      preview: () => svgPreviewById('towers'),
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
      preview: () => svgPreviewById('unequal'),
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
      preview: () => svgPreviewById('unruly'),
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
      preview: () => svgPreviewById('mosaic'),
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
      preview: () => svgPreviewById('rectangles'),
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
      preview: () => svgPreviewById('pearl'),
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
      preview: () => svgPreviewById('islands'),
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
      preview: () => svgPreviewById('singles'),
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
      preview: () => svgPreviewById('dominosa'),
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
      preview: () => svgPreviewById('flip'),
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
      preview: () => svgPreviewById('stars'),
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
      preview: () => svgPreviewById('galaxies'),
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
      preview: () => svgPreviewById('signpost'),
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
      preview: () => svgPreviewById('net'),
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
      preview: () => svgPreviewById('tracks'),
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
      preview: () => svgPreviewById('magnets'),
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
      preview: () => svgPreviewById('range'),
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
      preview: () => svgPreviewById('filling'),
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
      preview: () => svgPreviewById('undead'),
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
      preview: () => svgPreviewById('palisade'),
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
      preview: () => svgPreviewById('untangle'),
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
      preview: () => svgPreviewById('crosssums'),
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
      preview: () => svgPreviewById('map'),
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
      preview: () => svgPreviewById('flood'),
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
      preview: () => svgPreviewById('fifteen'),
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
      preview: () => svgPreviewById('clues'),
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
      preview: () => svgPreviewById('knights'),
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
      preview: () => svgPreviewById('zebra'),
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
      preview: () => svgPreviewById('cryptarithm'),
    },
    ...cubeEntries,
  ];
}
