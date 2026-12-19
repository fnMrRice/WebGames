namespace Galaxies {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /**
   * Dot coordinate in half-cell units:
   * Cell (r, c) has center (dx = 2*c + 1, dy = 2*r + 1).
   * Mirror of (r, c) across dot (dx, dy) is (mr = dy - r - 1, mc = dx - c - 1).
   */
  export interface Dot {
    readonly id: number;
    readonly dx: number; // 1 .. 2*w - 1
    readonly dy: number; // 1 .. 2*h - 1
  }

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly dots: readonly Dot[];
    readonly solutionOwner: readonly number[]; // dot id per cell
    readonly solutionEdges: readonly boolean[]; // internal edges: [vEdges (h*(w-1)), hEdges ((h-1)*w)]
  }

  export interface Hint {
    readonly edge: number;
    readonly action: 'add' | 'remove';
  }

  export interface Status {
    readonly cellValid: readonly boolean[]; // cell belongs to a valid symmetric 1-dot galaxy
    readonly validGalaxies: number;
    readonly totalGalaxies: number;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly edges: readonly boolean[];
    readonly history: readonly { edge: number; prev: boolean; next: boolean }[];
  }

  const SIZES: Record<Difficulty, { w: number; h: number }> = {
    easy:   { w: 5, h: 5 },
    medium: { w: 6, h: 6 },
    hard:   { w: 7, h: 7 },
  };

  /** Internal vertical walls between (r,c) and (r,c+1): count = h * (w - 1) */
  export function vWallCount(w: number, h: number): number {
    return h * (w - 1);
  }

  export function totalWallCount(w: number, h: number): number {
    return h * (w - 1) + (h - 1) * w;
  }

  export function vWallId(w: number, r: number, c: number): number {
    return r * (w - 1) + c;
  }

  export function hWallId(w: number, h: number, r: number, c: number): number {
    return h * (w - 1) + r * w + c;
  }

  export function dotSeedCells(w: number, h: number, dx: number, dy: number): number[] {
    const cells: number[] = [];
    const rs = dy % 2 === 1 ? [(dy - 1) / 2] : [dy / 2 - 1, dy / 2];
    const cs = dx % 2 === 1 ? [(dx - 1) / 2] : [dx / 2 - 1, dx / 2];
    for (const r of rs) {
      for (const c of cs) {
        if (r >= 0 && r < h && c >= 0 && c < w) cells.push(r * w + c);
      }
    }
    return cells;
  }

  function edgesFromOwners(w: number, h: number, owner: readonly number[]): boolean[] {
    const edges = new Array<boolean>(totalWallCount(w, h)).fill(false);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w - 1; c++) {
        if (owner[r * w + c] !== owner[r * w + c + 1]) edges[vWallId(w, r, c)] = true;
      }
    }
    for (let r = 0; r < h - 1; r++) {
      for (let c = 0; c < w; c++) {
        if (owner[r * w + c] !== owner[(r + 1) * w + c]) edges[hWallId(w, h, r, c)] = true;
      }
    }
    return edges;
  }

  export function countSolutions(
    w: number,
    h: number,
    dots: readonly Dot[],
    limit = 2,
    nodeLimit = 22000
  ): { count: number; solution: number[] | null; truncated: boolean } {
    const n = w * h;
    const owner = new Int32Array(n).fill(-1);
    const trail: number[] = [];

    function assign(idx: number, dotId: number): boolean {
      const cur = owner[idx]!;
      if (cur === dotId) return true;
      if (cur !== -1) return false;
      const dot = dots[dotId]!;
      const r = Math.floor(idx / w);
      const c = idx % w;
      const mr = dot.dy - r - 1;
      const mc = dot.dx - c - 1;
      if (mr < 0 || mr >= h || mc < 0 || mc >= w) return false;
      const midx = mr * w + mc;
      if (owner[midx] !== -1 && owner[midx] !== dotId) return false;

      trail.push(idx);
      owner[idx] = dotId;
      if (midx !== idx) {
        trail.push(midx);
        owner[midx] = dotId;
      }
      return true;
    }

    function undo(mark: number) {
      while (trail.length > mark) owner[trail.pop()!] = -1;
    }

    // Lock seed cells for each dot
    for (const dot of dots) {
      for (const idx of dotSeedCells(w, h, dot.dx, dot.dy)) {
        if (!assign(idx, dot.id)) return { count: 0, solution: null, truncated: false };
      }
    }

    // Precompute valid candidate dots for each cell
    const cellCands: number[][] = Array.from({ length: n }, (_, idx) => {
      const r = Math.floor(idx / w);
      const c = idx % w;
      const list: number[] = [];
      for (const dot of dots) {
        const mr = dot.dy - r - 1;
        const mc = dot.dx - c - 1;
        if (mr < 0 || mr >= h || mc < 0 || mc >= w) continue;
        const midx = mr * w + mc;
        if (owner[midx] !== -1 && owner[midx] !== dot.id) continue;
        list.push(dot.id);
      }
      return list;
    });

    function allGalaxiesConnected(): boolean {
      for (const dot of dots) {
        const seeds = dotSeedCells(w, h, dot.dx, dot.dy);
        if (seeds.length === 0) return false;
        let total = 0;
        for (let i = 0; i < n; i++) if (owner[i] === dot.id) total++;
        const vis = new Uint8Array(n);
        const q = [seeds[0]!];
        vis[seeds[0]!] = 1;
        for (let qi = 0; qi < q.length; qi++) {
          const cur = q[qi]!;
          const r = Math.floor(cur / w);
          const c = cur % w;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
              const ni = nr * w + nc;
              if (owner[ni] === dot.id && !vis[ni]) { vis[ni] = 1; q.push(ni); }
            }
          }
        }
        if (q.length !== total) return false;
      }
      return true;
    }

    let solutions = 0;
    let firstSol: number[] | null = null;
    let nodes = 0;

    function propagate(): boolean {
      let prevLen = -1;
      while (trail.length !== prevLen) {
        prevLen = trail.length;
        for (let i = 0; i < n; i++) {
          if (owner[i] !== -1) continue;
          const r = Math.floor(i / w);
          const c = i % w;
          let validCnt = 0;
          let lastDot = -1;
          for (const did of cellCands[i]!) {
            const dot = dots[did]!;
            const mr = dot.dy - r - 1;
            const mc = dot.dx - c - 1;
            const midx = mr * w + mc;
            if (owner[midx] !== -1 && owner[midx] !== did) continue;
            validCnt++;
            lastDot = did;
            if (validCnt > 1) break;
          }
          if (validCnt === 0) return false;
          if (validCnt === 1) {
            if (!assign(i, lastDot)) return false;
          }
        }
      }
      return true;
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      const mark = trail.length;
      if (!propagate()) {
        undo(mark);
        return;
      }

      // Pick unassigned cell with fewest valid candidate dots
      let pick = -1;
      let bestOpts: number[] | null = null;
      let bestCnt = 1e9;

      for (let i = 0; i < n; i++) {
        if (owner[i] !== -1) continue;
        const r = Math.floor(i / w);
        const c = i % w;
        const opts: number[] = [];
        for (const did of cellCands[i]!) {
          const dot = dots[did]!;
          const midx = (dot.dy - r - 1) * w + (dot.dx - c - 1);
          if (owner[midx] === -1 || owner[midx] === did) opts.push(did);
        }
        if (opts.length === 0) { undo(mark); return; }
        if (opts.length < bestCnt) {
          bestCnt = opts.length;
          pick = i;
          bestOpts = opts;
          if (bestCnt === 2) break;
        }
      }

      if (pick < 0) {
        if (allGalaxiesConnected()) {
          solutions++;
          if (!firstSol) firstSol = Array.from(owner);
        }
        undo(mark);
        return;
      }

      for (const did of bestOpts!) {
        if (solutions >= limit || nodes >= nodeLimit) break;
        const m = trail.length;
        if (assign(pick, did)) search();
        undo(m);
      }

      undo(mark);
    }

    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function tryBuildCandidate(w: number, h: number, rng: () => number): { dots: Dot[]; owner: number[] } | null {
    const n = w * h;
    const owner = new Array<number>(n).fill(-1);
    const dots: Dot[] = [];
    const galaxyCells: number[][] = [];

    // Generate candidate dot centers
    const allPos: { dx: number; dy: number }[] = [];
    for (let dy = 1; dy <= 2 * h - 1; dy++) {
      for (let dx = 1; dx <= 2 * w - 1; dx++) allPos.push({ dx, dy });
    }
    PuzzleCore.shuffle(allPos, rng);

    // Place initial galaxy seeds
    const targetDots = Math.max(4, Math.floor(n / 4.2));
    for (const pos of allPos) {
      if (dots.length >= targetDots) break;
      const seeds = dotSeedCells(w, h, pos.dx, pos.dy);
      if (seeds.some(i => owner[i] !== -1)) continue;
      const id = dots.length;
      dots.push({ id, dx: pos.dx, dy: pos.dy });
      galaxyCells.push(seeds.slice());
      for (const i of seeds) owner[i] = id;
    }

    // Symmetrically expand existing galaxies
    let grew = true;
    while (grew) {
      grew = false;
      const order = dots.map(d => d.id);
      PuzzleCore.shuffle(order, rng);
      for (const did of order) {
        const dot = dots[did]!;
        const cells = galaxyCells[did]!;
        if (cells.length >= 8) continue;
        const cands: number[] = [];
        for (const cur of cells) {
          const r = Math.floor(cur / w);
          const c = cur % w;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
            const ni = nr * w + nc;
            if (owner[ni] !== -1) continue;
            const mr = dot.dy - nr - 1;
            const mc = dot.dx - nc - 1;
            if (mr < 0 || mr >= h || mc < 0 || mc >= w) continue;
            const mi = mr * w + mc;
            if (owner[mi] !== -1) continue;
            if (!cands.includes(ni)) cands.push(ni);
          }
        }
        if (cands.length > 0) {
          const pick = cands[Math.floor(rng() * cands.length)]!;
          const pr = Math.floor(pick / w);
          const pc = pick % w;
          const mi = (dot.dy - pr - 1) * w + (dot.dx - pc - 1);
          owner[pick] = did;
          cells.push(pick);
          if (mi !== pick) {
            owner[mi] = did;
            cells.push(mi);
          }
          grew = true;
        }
      }
    }

    // Fill any remaining unassigned cells with 1x1 or 1x2 dots
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const i = r * w + c;
        if (owner[i] !== -1) continue;
        const id = dots.length;
        if (c + 1 < w && owner[i + 1] === -1 && rng() < 0.5) {
          dots.push({ id, dx: 2 * c + 2, dy: 2 * r + 1 });
          owner[i] = id;
          owner[i + 1] = id;
        } else if (r + 1 < h && owner[i + w] === -1 && rng() < 0.5) {
          dots.push({ id, dx: 2 * c + 1, dy: 2 * r + 2 });
          owner[i] = id;
          owner[i + w] = id;
        } else {
          dots.push({ id, dx: 2 * c + 1, dy: 2 * r + 1 });
          owner[i] = id;
        }
      }
    }

    const check = countSolutions(w, h, dots, 2, 16000);
    if (check.count !== 1 || check.truncated) return null;
    return { dots, owner };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const rng = PuzzleCore.createRng(`galaxies:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 90; attempt++) {
      const built = tryBuildCandidate(cfg.w, cfg.h, rng);
      if (built) {
        return {
          width: cfg.w,
          height: cfg.h,
          difficulty,
          seed,
          dots: built.dots,
          solutionOwner: built.owner,
          solutionEdges: edgesFromOwners(cfg.w, cfg.h, built.owner),
        };
      }
    }

    // Fallback: 1-cell galaxies
    const dots: Dot[] = [];
    const owner: number[] = [];
    for (let r = 0; r < cfg.h; r++) {
      for (let c = 0; c < cfg.w; c++) {
        const id = r * cfg.w + c;
        dots.push({ id, dx: 2 * c + 1, dy: 2 * r + 1 });
        owner.push(id);
      }
    }
    return {
      width: cfg.w,
      height: cfg.h,
      difficulty,
      seed,
      dots,
      solutionOwner: owner,
      solutionEdges: edgesFromOwners(cfg.w, cfg.h, owner),
    };
  }

  export function evaluate(puzzle: Puzzle, edges: readonly boolean[]): Status {
    const { width: w, height: h, dots } = puzzle;
    const n = w * h;
    const cellValid = new Array<boolean>(n).fill(false);
    const vis = new Uint8Array(n);

    let validGalaxies = 0;
    let errorCount = 0;

    for (let i = 0; i < n; i++) {
      if (vis[i]) continue;
      // BFS connected region bounded by current walls
      const q = [i];
      vis[i] = 1;
      const cellSet = new Set<number>([i]);
      for (let qi = 0; qi < q.length; qi++) {
        const cur = q[qi]!;
        const r = Math.floor(cur / w);
        const c = cur % w;
        if (c + 1 < w && !edges[vWallId(w, r, c)] && !vis[cur + 1]) {
          vis[cur + 1] = 1; q.push(cur + 1); cellSet.add(cur + 1);
        }
        if (c > 0 && !edges[vWallId(w, r, c - 1)] && !vis[cur - 1]) {
          vis[cur - 1] = 1; q.push(cur - 1); cellSet.add(cur - 1);
        }
        if (r + 1 < h && !edges[hWallId(w, h, r, c)] && !vis[cur + w]) {
          vis[cur + w] = 1; q.push(cur + w); cellSet.add(cur + w);
        }
        if (r > 0 && !edges[hWallId(w, h, r - 1, c)] && !vis[cur - w]) {
          vis[cur - w] = 1; q.push(cur - w); cellSet.add(cur - w);
        }
      }

      // Find dots strictly inside this region (all of a dot's seed cells belong to this region)
      const inDots: Dot[] = [];
      for (const dot of dots) {
        const seeds = dotSeedCells(w, h, dot.dx, dot.dy);
        if (seeds.every(s => cellSet.has(s))) inDots.push(dot);
      }

      if (inDots.length === 1) {
        const dot = inDots[0]!;
        let sym = true;
        for (const ci of q) {
          const r = Math.floor(ci / w);
          const c = ci % w;
          const mr = dot.dy - r - 1;
          const mc = dot.dx - c - 1;
          if (mr < 0 || mr >= h || mc < 0 || mc >= w || !cellSet.has(mr * w + mc)) {
            sym = false;
            break;
          }
        }
        if (sym) {
          validGalaxies++;
          for (const ci of q) cellValid[ci] = true;
        }
      } else if (inDots.length === 0) {
        errorCount++;
      }
    }

    // Also check no wall splits a dot's own seed cells
    for (const dot of dots) {
      const seeds = dotSeedCells(w, h, dot.dx, dot.dy);
      if (seeds.length >= 2) {
        for (let a = 0; a < seeds.length; a++) {
          for (let b = a + 1; b < seeds.length; b++) {
            const i1 = seeds[a]!;
            const i2 = seeds[b]!;
            const r1 = Math.floor(i1 / w), c1 = i1 % w;
            const r2 = Math.floor(i2 / w), c2 = i2 % w;
            if (r1 === r2 && Math.abs(c1 - c2) === 1 && edges[vWallId(w, r1, Math.min(c1, c2))]) errorCount++;
            if (c1 === c2 && Math.abs(r1 - r2) === 1 && edges[hWallId(w, h, Math.min(r1, r2), c1)]) errorCount++;
          }
        }
      }
    }

    const solved = validGalaxies === dots.length && errorCount === 0 && cellValid.every(Boolean);
    return { cellValid, validGalaxies, totalGalaxies: dots.length, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly edges: boolean[];
    private readonly history: { edge: number; prev: boolean; next: boolean }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.edges = new Array<boolean>(totalWallCount(this.puzzle.width, this.puzzle.height)).fill(false);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.edges);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    setEdge(edge: number, next: boolean): boolean {
      if (edge < 0 || edge >= this.edges.length) return false;
      const prev = this.edges[edge]!;
      if (prev === next) return false;
      this.edges[edge] = next;
      this.history.push({ edge, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleEdge(edge: number): boolean {
      if (edge < 0 || edge >= this.edges.length) return false;
      return this.setEdge(edge, !this.edges[edge]);
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.edges[step.edge] = step.prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.edges.fill(false);
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const sol = this.puzzle.solutionEdges;
      for (let e = 0; e < this.edges.length; e++) {
        if (this.edges[e] && !sol[e]) return { edge: e, action: 'remove' };
      }
      for (let e = 0; e < this.edges.length; e++) {
        if (sol[e] && !this.edges[e]) return { edge: e, action: 'add' };
      }
      return null;
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        edges: this.edges.slice(),
        history: this.history.slice(-250),
      };
    }

    static restore(raw: unknown): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      if (obj.v !== 1) return null;
      const diff = obj.difficulty;
      if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard') return null;
      if (typeof obj.seed !== 'string' || !obj.seed.trim()) return null;
      if (!Array.isArray(obj.edges)) return null;

      const game = new Game(diff, obj.seed);
      if (obj.edges.length !== game.edges.length) return null;
      for (let i = 0; i < obj.edges.length; i++) {
        if (typeof obj.edges[i] !== 'boolean') return null;
        game.edges[i] = obj.edges[i] as boolean;
      }
      game.started = game.edges.some(Boolean);
      game.won = game.status.solved;
      return game;
    }
  }
}
