// Palisade: draw interior walls to partition the grid into equal-size connected regions
// of size K while matching every cell's wall-count clue (including outer borders).

namespace Palisade {
  export type Difficulty = PuzzleCore.Difficulty;

  // 0 = empty, 1 = wall, 2 = open mark (cross)
  export type EdgeMark = 0 | 1 | 2;

  export interface PalisadePuzzle {
    readonly width: number;
    readonly height: number;
    readonly regionSize: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly clues: readonly number[]; // -1 = no clue, 0..3 = wall count
    readonly solutionWalls: readonly number[]; // length = hEdges + vEdges, 0 or 1
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly errorCount: number;
    readonly validRegions: number;
    readonly totalRegions: number;
    readonly badClues: readonly number[];
    readonly okClues: readonly number[];
    readonly completeRegionCells: readonly number[];
  }

  export interface HintMove {
    readonly edge: number;
    readonly wall: boolean;
  }

  const DIRS: readonly (readonly [number, number])[] = [
    [-1, 0], [1, 0], [0, -1], [0, 1],
  ];

  const CONFIG: Record<Difficulty, {
    width: number; height: number; regionSize: number; minClueRatio: number;
  }> = {
    easy: { width: 4, height: 4, regionSize: 4, minClueRatio: 0.35 },
    medium: { width: 5, height: 4, regionSize: 4, minClueRatio: 0.30 },
    hard: { width: 6, height: 5, regionSize: 5, minClueRatio: 0.28 },
  };

  export function hEdgeCount(w: number, h: number): number {
    return (h - 1) * w;
  }

  export function totalEdgeCount(w: number, h: number): number {
    return (h - 1) * w + h * (w - 1);
  }

  export function hEdgeIndex(w: number, r: number, c: number): number {
    return r * w + c; // between (r, c) and (r+1, c)
  }

  export function vEdgeIndex(w: number, h: number, r: number, c: number): number {
    return (h - 1) * w + r * (w - 1) + c; // between (r, c) and (r, c+1)
  }

  export function cellEdges(w: number, h: number, idx: number): { borderWalls: number; edges: number[] } {
    const r = Math.floor(idx / w);
    const c = idx % w;
    let borderWalls = 0;
    const edges: number[] = [];
    if (r === 0) borderWalls++;
    else edges.push(hEdgeIndex(w, r - 1, c));
    if (r === h - 1) borderWalls++;
    else edges.push(hEdgeIndex(w, r, c));
    if (c === 0) borderWalls++;
    else edges.push(vEdgeIndex(w, h, r, c - 1));
    if (c === w - 1) borderWalls++;
    else edges.push(vEdgeIndex(w, h, r, c));
    return { borderWalls, edges };
  }

  export function edgeCells(w: number, h: number, e: number): [number, number] {
    const hc = (h - 1) * w;
    if (e < hc) {
      const r = Math.floor(e / w);
      const c = e % w;
      return [r * w + c, (r + 1) * w + c];
    }
    const ve = e - hc;
    const r = Math.floor(ve / (w - 1));
    const c = ve % (w - 1);
    return [r * w + c, r * w + c + 1];
  }

  function generateEqualPartition(w: number, h: number, k: number, rng: () => number): number[] | null {
    const n = w * h;
    const reg = new Int32Array(n).fill(-1);
    const seen = new Uint8Array(n);
    const q = new Int32Array(n);

    function remainingDivisible(): boolean {
      seen.fill(0);
      for (let i = 0; i < n; i++) {
        if (reg[i] !== -1 || seen[i]) continue;
        let head = 0;
        let tail = 0;
        seen[i] = 1;
        q[tail++] = i;
        while (head < tail) {
          const u = q[head++]!;
          const ur = Math.floor(u / w);
          const uc = u % w;
          for (const [dr, dc] of DIRS) {
            const nr = ur + dr;
            const nc = uc + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const ni = nr * w + nc;
            if (reg[ni] === -1 && !seen[ni]) {
              seen[ni] = 1;
              q[tail++] = ni;
            }
          }
        }
        if (tail % k !== 0) return false;
      }
      return true;
    }

    const totalRegs = n / k;
    for (let rid = 0; rid < totalRegs; rid++) {
      // Pick first unassigned cell (prefer corners/low-degree to avoid dead ends)
      let start = -1;
      let bestDeg = 9;
      for (let i = 0; i < n; i++) {
        if (reg[i] !== -1) continue;
        const r = Math.floor(i / w);
        const c = i % w;
        let deg = 0;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < h && nc >= 0 && nc < w && reg[nr * w + nc] === -1) deg++;
        }
        if (deg < bestDeg) {
          bestDeg = deg;
          start = i;
        }
      }
      if (start < 0) return null;

      const cells: number[] = [start];
      reg[start] = rid;
      let ok = true;
      while (cells.length < k) {
        const frontier: number[] = [];
        for (const u of cells) {
          const ur = Math.floor(u / w);
          const uc = u % w;
          for (const [dr, dc] of DIRS) {
            const nr = ur + dr;
            const nc = uc + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const ni = nr * w + nc;
            if (reg[ni] === -1 && !frontier.includes(ni)) frontier.push(ni);
          }
        }
        if (frontier.length === 0) { ok = false; break; }
        PuzzleCore.shuffle(frontier, rng);
        let picked = false;
        for (const cand of frontier) {
          reg[cand] = rid;
          if (cells.length + 1 < k || remainingDivisible()) {
            cells.push(cand);
            picked = true;
            break;
          }
          reg[cand] = -1;
        }
        if (!picked) { ok = false; break; }
      }
      if (!ok) return null;
    }

    return Array.from(reg);
  }

  export function countSolutions(
    w: number,
    h: number,
    k: number,
    clues: readonly number[],
    limit = 2,
    nodeLimit = 30000,
    assumption?: {edge: number; wall: boolean},
  ): { count: number; sample: number[] | null; truncated: boolean } {
    const n = w * h;
    const eCount = totalEdgeCount(w, h);
    const cInfo = Array.from({ length: n }, (_, i) => cellEdges(w, h, i));
    const ePair = Array.from({ length: eCount }, (_, e) => edgeCells(w, h, e));

    // Precompute neighbor edges per cell
    const cellAdj: { nb: number; edge: number }[][] = Array.from({ length: n }, () => []);
    for (let e = 0; e < eCount; e++) {
      const [a, b] = ePair[e]!;
      cellAdj[a]!.push({ nb: b, edge: e });
      cellAdj[b]!.push({ nb: a, edge: e });
    }

    const init = new Int8Array(eCount).fill(-1); // -1 unknown, 0 open, 1 wall
    if (assumption) init[assumption.edge] = assumption.wall ? 1 : 0;
    let solutions = 0;
    let sample: number[] | null = null;
    let nodes = 0;

    const compId = new Int32Array(n);
    const compSize = new Int32Array(n);
    const q = new Int32Array(n);

    function propagate(st: Int8Array): boolean {
      let changed = true;
      while (changed) {
        changed = false;

        // 1. Cell wall-count clues
        for (let i = 0; i < n; i++) {
          const target = clues[i]!;
          if (target < 0) continue;
          const info = cInfo[i]!;
          let walls = info.borderWalls;
          let unks = 0;
          for (let j = 0; j < info.edges.length; j++) {
            const v = st[info.edges[j]!]!;
            if (v === 1) walls++;
            else if (v === -1) unks++;
          }
          if (walls > target || walls + unks < target) return false;
          if (unks > 0) {
            if (walls === target) {
              for (let j = 0; j < info.edges.length; j++) {
                const e = info.edges[j]!;
                if (st[e] === -1) { st[e] = 0; changed = true; }
              }
            } else if (walls + unks === target) {
              for (let j = 0; j < info.edges.length; j++) {
                const e = info.edges[j]!;
                if (st[e] === -1) { st[e] = 1; changed = true; }
              }
            }
          }
        }

        // 2. Open-edge components (must have size <= k; if == k, close boundary)
        compId.fill(-1);
        let cid = 0;
        for (let i = 0; i < n; i++) {
          if (compId[i] !== -1) continue;
          let head = 0;
          let tail = 0;
          compId[i] = cid;
          q[tail++] = i;
          while (head < tail) {
            const u = q[head++]!;
            const adj = cellAdj[u]!;
            for (let j = 0; j < adj.length; j++) {
              const item = adj[j]!;
              if (st[item.edge] === 0 && compId[item.nb] === -1) {
                compId[item.nb] = cid;
                q[tail++] = item.nb;
              }
            }
          }
          if (tail > k) return false;
          compSize[cid] = tail;
          cid++;
        }

        for (let e = 0; e < eCount; e++) {
          const [a, b] = ePair[e]!;
          const ca = compId[a]!;
          const cb = compId[b]!;
          if (ca === cb) {
            // Same open component -> cannot have internal wall
            if (st[e] === 1) return false;
            if (st[e] === -1) { st[e] = 0; changed = true; }
          } else if (compSize[ca]! + compSize[cb]! > k) {
            // Merging would exceed k -> must be a wall
            if (st[e] === 0) return false;
            if (st[e] === -1) { st[e] = 1; changed = true; }
          }
        }

        // 3. Non-wall components (size must be multiple of k; if == k, all internal edges open)
        compId.fill(-1);
        cid = 0;
        for (let i = 0; i < n; i++) {
          if (compId[i] !== -1) continue;
          let head = 0;
          let tail = 0;
          compId[i] = cid;
          q[tail++] = i;
          while (head < tail) {
            const u = q[head++]!;
            const adj = cellAdj[u]!;
            for (let j = 0; j < adj.length; j++) {
              const item = adj[j]!;
              if (st[item.edge] !== 1 && compId[item.nb] === -1) {
                compId[item.nb] = cid;
                q[tail++] = item.nb;
              }
            }
          }
          if (tail % k !== 0) return false;
          compSize[cid] = tail;
          cid++;
        }

        for (let e = 0; e < eCount; e++) {
          if (st[e] !== -1) continue;
          const [a, b] = ePair[e]!;
          if (compId[a] === compId[b] && compSize[compId[a]!] === k) {
            st[e] = 0;
            changed = true;
          }
        }
      }
      return true;
    }

    function dfs(st: Int8Array): void {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      if (!propagate(st)) return;

      // Pick unknown edge touching a clue cell first
      let pick = -1;
      for (let e = 0; e < eCount; e++) {
        if (st[e] !== -1) continue;
        const [a, b] = ePair[e]!;
        if (clues[a]! >= 0 || clues[b]! >= 0) {
          pick = e;
          break;
        }
        if (pick < 0) pick = e;
      }

      if (pick < 0) {
        solutions++;
        if (!sample) sample = Array.from(st, v => (v === 1 ? 1 : 0));
        return;
      }

      for (const val of [1, 0] as const) {
        if (solutions >= limit || nodes >= nodeLimit) return;
        const next = st.slice();
        next[pick] = val;
        dfs(next);
      }
    }

    dfs(init);
    return { count: solutions, sample, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, seed?: string): PalisadePuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`palisade:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { width: w, height: h, regionSize: k } = cfg;
    const n = w * h;
    const eCount = totalEdgeCount(w, h);
    const minClues = Math.max(4, Math.round(n * cfg.minClueRatio));

    for (let attempt = 0; attempt < 250; attempt++) {
      const reg = generateEqualPartition(w, h, k, rng);
      if (!reg) continue;

      const walls = new Array<number>(eCount).fill(0);
      for (let e = 0; e < eCount; e++) {
        const [a, b] = edgeCells(w, h, e);
        if (reg[a] !== reg[b]) walls[e] = 1;
      }

      const clues = new Array<number>(n);
      for (let i = 0; i < n; i++) {
        const info = cellEdges(w, h, i);
        let cnt = info.borderWalls;
        for (const e of info.edges) {
          if (walls[e] === 1) cnt++;
        }
        clues[i] = cnt;
      }

      const init = countSolutions(w, h, k, clues, 2, 10000);
      if (init.count !== 1 || init.truncated) continue;

      let remaining = n;
      const order = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
      for (const idx of order) {
        if (remaining <= minClues) break;
        const saved = clues[idx]!;
        clues[idx] = -1;
        const res = countSolutions(w, h, k, clues, 2, 10000);
        if (res.count === 1 && !res.truncated) {
          remaining--;
        } else {
          clues[idx] = saved;
        }
      }

      const finalCheck = countSolutions(w, h, k, clues, 2, 25000);
      if (finalCheck.count === 1 && !finalCheck.truncated) {
        return { width: w, height: h, regionSize: k, difficulty, seed: actualSeed, clues, solutionWalls: walls };
      }
    }

    // Fallback: horizontal stripes of size w (if w == k) or vertical stripes
    const walls = new Array<number>(eCount).fill(0);
    for (let r = 0; r < h - 1; r++) {
      for (let c = 0; c < w; c++) walls[hEdgeIndex(w, r, c)] = 1;
    }
    const clues = new Array<number>(n);
    for (let i = 0; i < n; i++) {
      const info = cellEdges(w, h, i);
      clues[i] = info.borderWalls + info.edges.filter(e => walls[e] === 1).length;
    }
    return { width: w, height: h, regionSize: k, difficulty, seed: actualSeed, clues, solutionWalls: walls };
  }

  export function validate(puzzle: PalisadePuzzle, marks: readonly EdgeMark[]): ValidationResult {
    const { width: w, height: h, regionSize: k, clues } = puzzle;
    const n = w * h;
    const eCount = totalEdgeCount(w, h);
    const badClues: number[] = [];
    const okClues: number[] = [];

    for (let i = 0; i < n; i++) {
      const target = clues[i]!;
      if (target < 0) continue;
      const info = cellEdges(w, h, i);
      let walls = info.borderWalls;
      for (const e of info.edges) {
        if (marks[e] === 1) walls++;
      }
      if (walls === target) okClues.push(i);
      else if (walls > target) badClues.push(i);
    }

    // Connected components bounded by walls (marks[e] === 1)
    const seen = new Uint8Array(n);
    const cellAdj: { nb: number; edge: number }[][] = Array.from({ length: n }, () => []);
    for (let e = 0; e < eCount; e++) {
      const [a, b] = edgeCells(w, h, e);
      cellAdj[a]!.push({ nb: b, edge: e });
      cellAdj[b]!.push({ nb: a, edge: e });
    }

    let validRegions = 0;
    const totalRegions = Math.floor(n / k);
    const completeRegionCells: number[] = [];
    let internalWallErrors = 0;

    for (let i = 0; i < n; i++) {
      if (seen[i]) continue;
      const comp: number[] = [i];
      seen[i] = 1;
      let head = 0;
      while (head < comp.length) {
        const u = comp[head++]!;
        for (const item of cellAdj[u]!) {
          if (marks[item.edge] !== 1 && !seen[item.nb]) {
            seen[item.nb] = 1;
            comp.push(item.nb);
          }
        }
      }
      if (comp.length === k) {
        // Check no internal dangling walls inside this component
        const compSet = new Set(comp);
        let hasInternal = false;
        for (const u of comp) {
          for (const item of cellAdj[u]!) {
            if (marks[item.edge] === 1 && compSet.has(item.nb)) hasInternal = true;
          }
        }
        if (!hasInternal) {
          validRegions++;
          for (const u of comp) completeRegionCells.push(u);
        } else {
          internalWallErrors++;
        }
      }
    }

    const totalClues = clues.filter(c => c >= 0).length;
    const allCluesOk = okClues.length === totalClues;
    const solved = validRegions === totalRegions && allCluesOk && badClues.length === 0 && internalWallErrors === 0;
    return {
      solved,
      errorCount: badClues.length + internalWallErrors,
      validRegions,
      totalRegions,
      badClues,
      okClues,
      completeRegionCells,
    };
  }

  export function getHint(puzzle: PalisadePuzzle, marks: readonly EdgeMark[]): HintMove | null {
    const eCount = totalEdgeCount(puzzle.width, puzzle.height);
    for (let e = 0; e < eCount; e++) {
      if (marks[e] === 1 && puzzle.solutionWalls[e] === 0) return { edge: e, wall: false };
    }
    for (let e = 0; e < eCount; e++) {
      if (puzzle.solutionWalls[e] === 1 && marks[e] !== 1) return { edge: e, wall: true };
    }
    return null;
  }
}
