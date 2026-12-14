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
    const v = validate(puzzle, colors);
    // Fix a conflicting non-given region first
    if (v.badRegions.length > 0) {
      for (const r of v.badRegions) {
        if (puzzle.givens[r] === 0) {
          return { region: r, color: puzzle.solution[r]! };
        }
      }
    }
    // Try completing from player's current coloring
    const completion = solve4Color(puzzle.regionCount, puzzle.adj, colors) ?? puzzle.solution;
    for (let r = 0; r < puzzle.regionCount; r++) {
      if (colors[r] === 0) return { region: r, color: completion[r]! };
    }
    return null;
  }
}
