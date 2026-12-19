// Map (Four Color): color every irregular region on a planar map with 4 colors
// so no two regions sharing an edge have the same color.

namespace MapPuzzle {
  export type Difficulty = PuzzleCore.Difficulty;

  export interface MapData {
    readonly width: number;
    readonly height: number;
    readonly regionCount: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly cellRegion: readonly number[]; // length w*h, values 0..regionCount-1
    readonly adj: readonly (readonly number[])[]; // adjacency list per region
    readonly centers: readonly (readonly [number, number])[]; // representative (r, c) per region
    readonly givens: readonly number[]; // 0 = blank, 1..4 = fixed color
    readonly solution: readonly number[]; // 1..4
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly errorCount: number;
    readonly coloredCount: number;
    readonly totalRegions: number;
    readonly badRegions: readonly number[];
  }

  export interface HintMove {
    readonly region: number;
    readonly color: number;
    readonly reason: string;
    readonly kind: NumberHints.Kind;
  }

  const DIRS: readonly (readonly [number, number])[] = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ];

  const CONFIG: Record<Difficulty, {
    width: number; height: number; regions: number; givenCount: number;
  }> = {
    easy: { width: 10, height: 10, regions: 10, givenCount: 3 },
    medium: { width: 12, height: 12, regions: 16, givenCount: 4 },
    hard: { width: 14, height: 14, regions: 22, givenCount: 5 },
  };

  export function solve4Color(
    regionCount: number,
    adj: readonly (readonly number[])[],
    fixed: readonly number[],
    rng?: () => number,
  ): number[] | null {
    if (fixed.length !== regionCount || fixed.some((c, r) =>
      !Number.isInteger(c) || c < 0 || c > 4 || (c > 0 && adj[r]!.some(i => fixed[i] === c)))) return null;
    const col = fixed.slice();
    let steps = 0;

    function bt(colored: number): boolean {
      if (steps++ > 30000) return false;
      if (colored === regionCount) return true;

      // Pick uncolored region with fewest available colors (DSATUR / MRV)
      let bestR = -1;
      let bestAvail = 5;
      let bestMask = 0;
      for (let r = 0; r < regionCount; r++) {
        if (col[r] !== 0) continue;
        let used = 0;
        for (const nb of adj[r]!) {
          const nc = col[nb]!;
          if (nc > 0) used |= 1 << (nc - 1);
        }
        const availMask = 15 & ~used;
        if (availMask === 0) return false;
        let cnt = 0;
        for (let c = 0; c < 4; c++) if (availMask & (1 << c)) cnt++;
        if (cnt < bestAvail) {
          bestAvail = cnt;
          bestR = r;
          bestMask = availMask;
          if (cnt === 1) break;
        }
      }
      if (bestR < 0) return false;

      const order = [1, 2, 3, 4];
      if (rng) PuzzleCore.shuffle(order, rng);
      for (const c of order) {
        if ((bestMask & (1 << (c - 1))) === 0) continue;
        col[bestR] = c;
        if (bt(colored + 1)) return true;
        col[bestR] = 0;
      }
      return false;
    }

    const initColored = col.filter(c => c > 0).length;
    return bt(initColored) ? col : null;
  }

  export function generate(difficulty: Difficulty, seed?: string): MapData {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`map:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { width: w, height: h, regions: R, givenCount } = cfg;
    const n = w * h;

    // Pick R random seed cells well-distributed across the grid
    const cellRegion = new Array<number>(n).fill(-1);
    const frontier: number[][] = Array.from({ length: R }, () => []);
    const allCells = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
    for (let rid = 0; rid < R; rid++) {
      const start = allCells[rid]!;
      cellRegion[start] = rid;
      frontier[rid]!.push(start);
    }

    // Randomized multi-source growth until every cell belongs to a region
    let unassigned = n - R;
    while (unassigned > 0) {
      let progressed = false;
      const order = PuzzleCore.shuffle(Array.from({ length: R }, (_, i) => i), rng);
      for (const rid of order) {
        const list = frontier[rid]!;
        while (list.length > 0) {
          const pickIdx = Math.floor(rng() * list.length);
          const u = list[pickIdx]!;
          const ur = Math.floor(u / w);
          const uc = u % w;
          const openNbs: number[] = [];
          for (const [dr, dc] of DIRS) {
            const nr = ur + dr;
            const nc = uc + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const ni = nr * w + nc;
            if (cellRegion[ni] === -1) openNbs.push(ni);
          }
          if (openNbs.length === 0) {
            list.splice(pickIdx, 1);
            continue;
          }
          const target = openNbs[Math.floor(rng() * openNbs.length)]!;
          cellRegion[target] = rid;
          list.push(target);
          unassigned--;
          progressed = true;
          break;
        }
      }
      if (!progressed) break;
    }

    // Build adjacency list
    const adjSets: Set<number>[] = Array.from({ length: R }, () => new Set<number>());
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const a = cellRegion[r * w + c]!;
        if (c + 1 < w) {
          const b = cellRegion[r * w + c + 1]!;
          if (a !== b) { adjSets[a]!.add(b); adjSets[b]!.add(a); }
        }
        if (r + 1 < h) {
          const b = cellRegion[(r + 1) * w + c]!;
          if (a !== b) { adjSets[a]!.add(b); adjSets[b]!.add(a); }
        }
      }
    }
    const adj = adjSets.map(s => Array.from(s));

    // Compute representative interior cell for each region (closest to centroid)
    const centers: [number, number][] = [];
    for (let rid = 0; rid < R; rid++) {
      let sr = 0;
      let sc = 0;
      const cells: number[] = [];
      for (let i = 0; i < n; i++) {
        if (cellRegion[i] === rid) {
          sr += Math.floor(i / w);
          sc += i % w;
          cells.push(i);
        }
      }
      const cr = sr / Math.max(1, cells.length);
      const cc = sc / Math.max(1, cells.length);
      let best = cells[0]!;
      let bestD = 1e9;
      for (const idx of cells) {
        const d = Math.hypot(Math.floor(idx / w) - cr, (idx % w) - cc);
        if (d < bestD) { bestD = d; best = idx; }
      }
      centers.push([Math.floor(best / w), best % w]);
    }

    const empty = new Array<number>(R).fill(0);
    const solution = solve4Color(R, adj, empty, rng) ?? new Array<number>(R).fill(1);

    // Pick anchor givens
    const givens = new Array<number>(R).fill(0);
    const pickOrder = PuzzleCore.shuffle(Array.from({ length: R }, (_, i) => i), rng);
    for (let k = 0; k < Math.min(givenCount, R); k++) {
      const rid = pickOrder[k]!;
      givens[rid] = solution[rid]!;
    }

    return {
      width: w,
      height: h,
      regionCount: R,
      difficulty,
      seed: actualSeed,
      cellRegion,
      adj,
      centers,
      givens,
      solution,
    };
  }

  export function validate(puzzle: MapData, colors: readonly number[]): ValidationResult {
    const R = puzzle.regionCount;
    const badSet = new Set<number>();
    let coloredCount = 0;
    for (let r = 0; r < R; r++) {
      const c = colors[r]!;
      if (c > 0) {
        coloredCount++;
        for (const nb of puzzle.adj[r]!) {
          if (colors[nb] === c) {
            badSet.add(r);
            badSet.add(nb);
          }
        }
      }
    }
    const solved = coloredCount === R && badSet.size === 0;
    return {
      solved,
      errorCount: badSet.size,
      coloredCount,
      totalRegions: R,
      badRegions: Array.from(badSet),
    };
  }

  export function getHint(puzzle: MapData, colors: readonly number[]): HintMove | null {
    const { regionCount: n, centers, adj, givens } = puzzle;
    const palette = hintText('红 黄 绿 蓝', '紅 黃 綠 藍', 'red yellow green blue', '赤 黄 緑 青').split(' ');
    const paint = (c: number): string => `${c}·${palette[c - 1]}`;
    const location = (r: number): string => `R${centers[r]![0] + 1}C${centers[r]![1] + 1}`;
    const used = (r: number): number[] => [...new Set(adj[r]!.map(i => colors[i]!).filter(Boolean))];
    const clear = (r: number, why: string, kind: NumberHints.Kind = 'choice'): HintMove => ({
      region: r, color: 0, kind,
      reason: `${why}\n${hintText('先清除', '先清除', 'Clear', '先に消す')} ${location(r)} (${paint(colors[r]!)})`,
    });
    const conflict = validate(puzzle, colors).badRegions.find(r => !givens[r]);
    if (conflict !== undefined) {
      const other = adj[conflict]!.find(i => colors[i] === colors[conflict])!;
      const pair = `${location(conflict)} + ${location(other)} = ${paint(colors[conflict]!)}`;
      return clear(conflict, pair + hintText('，共边不能同色。', '，共邊不能同色。',
        '. These regions share an edge and must differ.', '。辺を共有する領域は同色にできません。'),
        givens[other] ? 'rule' : 'choice');
    }
    const completion = solve4Color(n, adj, colors);
    if (!completion) {
      // A locally valid partial coloring can still trap an uncolored region.
      // Prefer undoing a single move that has a verified completion.
      const painted = colors.flatMap((c, r) => c && !givens[r] ? [r] : []);
      for (const r of painted) {
        const trial = colors.slice();
        trial[r] = 0;
        const alternative = solve4Color(n, adj, trial);
        if (!alternative || alternative[r] === colors[r]) continue;
        const choice = `${location(r)} → ${paint(alternative[r]!)}`;
        return clear(r, hintText('当前未找到完整着色。保留其他区域时可改为 ',
          '目前未找到完整著色。保留其他區域時可改為 ',
          'No completion found. Keeping the other regions, one working change is ',
          'この状態では解が見つかりません。他の領域を保てる変更例 ') + choice);
      }
      const rebuilt = solve4Color(n, adj, givens);
      const r = painted.find(i => rebuilt && colors[i] !== rebuilt[i]);
      if (!rebuilt || r === undefined) return null;
      const alternative = location(r) + ' → ' + paint(rebuilt[r]!);
      return clear(r, hintText('当前未找到完整着色。从预设颜色推得的可行示例为 ',
        '目前未找到完整著色。從預設顏色推得的可行範例為 ',
        'No completion found. One possible coloring from the givens uses ',
        '解が見つかりません。指定色から塗り直した一例は ') + alternative);
    }
    const blanks = colors.flatMap((c, r) => c ? [] : [r]);
    const r = blanks.sort((a, b) => used(b).length - used(a).length)[0];
    if (r === undefined) return null;
    const excluded = used(r);
    const options = [1, 2, 3, 4].filter(c => !excluded.includes(c));
    const neighbors = excluded.map(paint).join(', ') || '∅';
    const why = hintText('共边区域已用的颜色不能再选', '共邊區域已用的顏色不能再選',
      'Exclude colors across shared edges', '辺を共有する領域の色を除外');
    const result = options.length === 1
      ? hintText('只剩', '只剩', 'Only possibility', '残る候補')
      : hintText('一种可完成的选择', '一種可完成的選擇', 'One choice with a full completion', '最後まで塗れる一例');
    const reason = `${why} {${neighbors}} → {${options.map(paint).join(', ')}}\n${result} → ${location(r)} = ${paint(completion[r]!)}`;
    return { region: r, color: completion[r]!, reason, kind: options.length === 1 ? 'rule' : 'choice' };
  }
}
