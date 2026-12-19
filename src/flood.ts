// Flood: flood-fill the grid from top-left into a single uniform color within the move limit.

namespace Flood {
  export type Difficulty = PuzzleCore.Difficulty;

  export interface FloodPuzzle {
    readonly width: number;
    readonly height: number;
    readonly numColors: number; // 5 or 6 (colors are 1..numColors)
    readonly moveLimit: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly initial: readonly number[];
  }

  const DIRS: readonly (readonly [number, number])[] = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ];

  const CONFIG: Record<Difficulty, {
    size: number; numColors: number; margin: number;
  }> = {
    easy: { size: 8, numColors: 5, margin: 2 },
    medium: { size: 10, numColors: 6, margin: 1 },
    hard: { size: 12, numColors: 6, margin: 0 },
  };

  export function getFloodRegion(w: number, h: number, grid: readonly number[]): Uint8Array {
    const n = w * h;
    const region = new Uint8Array(n);
    const startColor = grid[0]!;
    const q: number[] = [0];
    region[0] = 1;
    let head = 0;
    while (head < q.length) {
      const u = q[head++]!;
      const r = Math.floor(u / w);
      const c = u % w;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        const ni = nr * w + nc;
        if (!region[ni] && grid[ni] === startColor) {
          region[ni] = 1;
          q.push(ni);
        }
      }
    }
    return region;
  }

  export function applyFlood(w: number, h: number, grid: readonly number[], newColor: number): number[] {
    if (grid[0] === newColor) return grid.slice();
    const region = getFloodRegion(w, h, grid);
    const next = grid.slice();
    for (let i = 0; i < next.length; i++) {
      if (region[i]) next[i] = newColor;
    }
    return next;
  }

  export function regionSize(w: number, h: number, grid: readonly number[]): number {
    const reg = getFloodRegion(w, h, grid);
    let cnt = 0;
    for (let i = 0; i < reg.length; i++) if (reg[i]) cnt++;
    return cnt;
  }

  export function isSolved(grid: readonly number[]): boolean {
    const c0 = grid[0];
    for (let i = 1; i < grid.length; i++) {
      if (grid[i] !== c0) return false;
    }
    return true;
  }

  // 2-ply greedy lookahead hint
  export function bestColor(w: number, h: number, numColors: number, grid: readonly number[]): number {
    return analyzeColors(w,h,numColors,grid).color;
  }

  export function analyzeColors(w: number, h: number, numColors: number, grid: readonly number[]) {
    const curColor = grid[0]!;
    const curSize = regionSize(w, h, grid);
    let best = {color:curColor, before:curSize, after:curSize, two:curSize, follow:curColor};

    for (let c1 = 1; c1 <= numColors; c1++) {
      if (c1 === curColor) continue;
      const g1 = applyFlood(w, h, grid, c1);
      const s1 = regionSize(w, h, g1);
      if (s1 === w * h) return {color:c1, before:curSize, after:s1, two:s1, follow:c1};
      if (s1 <= curSize) continue;

      let s2Max = s1;
      let follow = c1;
      for (let c2 = 1; c2 <= numColors; c2++) {
        if (c2 === c1) continue;
        const g2 = applyFlood(w, h, g1, c2);
        const s2 = regionSize(w, h, g2);
        if (s2 > s2Max) { s2Max = s2; follow = c2; }
      }
      if (s2Max > best.two || (s2Max === best.two && s1 > best.after)) {
        best = {color:c1, before:curSize, after:s1, two:s2Max, follow};
      }
    }
    return best;
  }

  export function solveGreedy(w: number, h: number, numColors: number, initial: readonly number[]): number[] {
    let g = initial.slice();
    const moves: number[] = [];
    let guard = 0;
    while (!isSolved(g) && guard < 100) {
      guard++;
      const c = bestColor(w, h, numColors, g);
      moves.push(c);
      g = applyFlood(w, h, g, c);
    }
    return moves;
  }

  export function generate(difficulty: Difficulty, seed?: string): FloodPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`flood:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { size, numColors, margin } = cfg;
    const n = size * size;

    const initial = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      initial[i] = 1 + Math.floor(rng() * numColors);
    }
    // Ensure not already uniform
    if (isSolved(initial)) initial[n - 1] = (initial[0]! % numColors) + 1;

    const par = solveGreedy(size, size, numColors, initial).length;
    const moveLimit = par + margin;
    return { width: size, height: size, numColors, moveLimit, difficulty, seed: actualSeed, initial };
  }
}
