namespace Bridges {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  export type BridgeCount = 0 | 1 | 2;

  export interface Island {
    readonly id: number;
    readonly r: number;
    readonly c: number;
    readonly req: number;
  }

  export interface EdgeDef {
    readonly id: number;
    readonly a: number; // island id
    readonly b: number; // island id
    readonly dir: 'h' | 'v';
  }

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly islands: readonly Island[];
    readonly edges: readonly EdgeDef[];
    readonly crosses: readonly (readonly number[])[];
    readonly solution: readonly BridgeCount[];
  }

  export interface Hint {
    readonly edgeId: number;
    readonly target: BridgeCount;
  }

  export interface ExplainedHint extends Hint {
    readonly kind: 'rule' | 'contradiction' | 'example';
    readonly minimum: number; // additional bridges required, not an exact final count
    readonly reason: string;
  }

  interface Bounds {
    minimum: readonly BridgeCount[];
    maximum?: { edgeId: number; value: BridgeCount };
  }

  export interface Status {
    readonly islandDeg: readonly number[];
    readonly islandState: readonly (0 | 1 | 2)[]; // 0 pending, 1 satisfied, 2 over
    readonly totalBridges: number;
    readonly targetBridges: number;
    readonly connected: boolean;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly bridges: readonly BridgeCount[];
    readonly history: readonly { edgeId: number; prev: BridgeCount; next: BridgeCount }[];
  }

  const SIZES: Record<Difficulty, { w: number; h: number; islands: number; extraProb: number }> = {
    easy:   { w: 7,  h: 7,  islands: 10, extraProb: 0.25 },
    medium: { w: 9,  h: 9,  islands: 16, extraProb: 0.30 },
    hard:   { w: 11, h: 11, islands: 24, extraProb: 0.32 },
  };

  export function buildGraph(
    w: number,
    h: number,
    islands: readonly Island[]
  ): { edges: EdgeDef[]; crosses: number[][] } {
    const grid = new Int32Array(w * h).fill(-1);
    for (const isl of islands) grid[isl.r * w + isl.c] = isl.id;

    const edges: EdgeDef[] = [];
    for (const isl of islands) {
      // Look right
      for (let c = isl.c + 1; c < w; c++) {
        const other = grid[isl.r * w + c]!;
        if (other !== -1) {
          edges.push({ id: edges.length, a: isl.id, b: other, dir: 'h' });
          break;
        }
      }
      // Look down
      for (let r = isl.r + 1; r < h; r++) {
        const other = grid[r * w + isl.c]!;
        if (other !== -1) {
          edges.push({ id: edges.length, a: isl.id, b: other, dir: 'v' });
          break;
        }
      }
    }

    const crosses: number[][] = Array.from({ length: edges.length }, () => []);
    for (let i = 0; i < edges.length; i++) {
      const e1 = edges[i]!;
      if (e1.dir !== 'h') continue;
      const r = islands[e1.a]!.r;
      const c1 = Math.min(islands[e1.a]!.c, islands[e1.b]!.c);
      const c2 = Math.max(islands[e1.a]!.c, islands[e1.b]!.c);
      for (let j = 0; j < edges.length; j++) {
        const e2 = edges[j]!;
        if (e2.dir !== 'v') continue;
        const c = islands[e2.a]!.c;
        const r1 = Math.min(islands[e2.a]!.r, islands[e2.b]!.r);
        const r2 = Math.max(islands[e2.a]!.r, islands[e2.b]!.r);
        if (r > r1 && r < r2 && c > c1 && c < c2) {
          crosses[i]!.push(j);
          crosses[j]!.push(i);
        }
      }
    }

    return { edges, crosses };
  }

  export function isConnected(islandCount: number, edges: readonly EdgeDef[], bridges: readonly BridgeCount[]): boolean {
    if (islandCount <= 1) return true;
    const uf = new PuzzleCore.UnionFind(islandCount);
    for (let i = 0; i < edges.length; i++) {
      if (bridges[i]! > 0) uf.union(edges[i]!.a, edges[i]!.b);
    }
    return uf.components === 1;
  }

  export function countSolutions(
    islands: readonly Island[],
    edges: readonly EdgeDef[],
    crosses: readonly (readonly number[])[],
    limit = 2,
    nodeLimit = 24000,
    bounds?: Bounds,
  ): { count: number; solution: BridgeCount[] | null; truncated: boolean } {
    const nIsl = islands.length;
    const nEdge = edges.length;
    const islEdges: number[][] = Array.from({ length: nIsl }, () => []);
    for (const e of edges) {
      islEdges[e.a]!.push(e.id);
      islEdges[e.b]!.push(e.id);
    }

    // Domain bounds for each edge: lo[e]..hi[e] in [0..2]
    const lo = new Int8Array(nEdge);
    const hi = new Int8Array(nEdge).fill(2);

    interface TrailEntry { e: number; prevLo: number; prevHi: number; }
    const trail: TrailEntry[] = [];

    let solutions = 0;
    let firstSol: BridgeCount[] | null = null;
    let nodes = 0;

    function tighten(e: number, newLo: number, newHi: number): boolean {
      const cl = lo[e]!;
      const ch = hi[e]!;
      const nl = Math.max(cl, newLo);
      const nh = Math.min(ch, newHi);
      if (nl > nh) return false;
      if (nl === cl && nh === ch) return true;
      trail.push({ e, prevLo: cl, prevHi: ch });
      lo[e] = nl;
      hi[e] = nh;
      if (nl > 0) {
        for (const cr of crosses[e]!) {
          if (!tighten(cr, 0, 0)) return false;
        }
      }
      return true;
    }

    function undo(mark: number) {
      while (trail.length > mark) {
        const t = trail.pop()!;
        lo[t.e] = t.prevLo;
        hi[t.e] = t.prevHi;
      }
    }

    function propagate(): boolean {
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < nIsl; i++) {
          const req = islands[i]!.req;
          const es = islEdges[i]!;
          let minSum = 0;
          let maxSum = 0;
          for (let j = 0; j < es.length; j++) {
            const e = es[j]!;
            minSum += lo[e]!;
            maxSum += hi[e]!;
          }
          if (minSum > req || maxSum < req) return false;
          for (let j = 0; j < es.length; j++) {
            const e = es[j]!;
            const otherMin = minSum - lo[e]!;
            const otherMax = maxSum - hi[e]!;
            const reqLo = req - otherMax;
            const reqHi = req - otherMin;
            if (reqLo > lo[e]! || reqHi < hi[e]!) {
              if (!tighten(e, reqLo, reqHi)) return false;
              changed = true;
              break;
            }
          }
        }
      }

      // Connectivity upper-bound check: using all edges with hi > 0, graph must be connected
      const ufMax = new PuzzleCore.UnionFind(nIsl);
      for (let e = 0; e < nEdge; e++) {
        if (hi[e]! > 0) ufMax.union(edges[e]!.a, edges[e]!.b);
      }
      if (ufMax.components > 1) return false;

      // Isolated closed component check: if a component of fixed bridges is completely saturated
      // (all its islands have minSum === req === maxSum) yet doesn't contain all islands, prune!
      const ufMin = new PuzzleCore.UnionFind(nIsl);
      for (let e = 0; e < nEdge; e++) {
        if (lo[e]! > 0) ufMin.union(edges[e]!.a, edges[e]!.b);
      }
      if (ufMin.components > 1) {
        const compSize = new Int32Array(nIsl);
        const compOpen = new Uint8Array(nIsl);
        for (let i = 0; i < nIsl; i++) {
          const r = ufMin.find(i);
          compSize[r] = compSize[r]! + 1;
          for (const e of islEdges[i]!) {
            if (hi[e]! > lo[e]!) {
              compOpen[r] = 1;
              break;
            }
          }
        }
        for (let i = 0; i < nIsl; i++) {
          if (compSize[i]! > 0 && compSize[i]! < nIsl && compOpen[i] === 0) return false;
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

      // Pick first undecided edge (prefer smallest domain)
      let pick = -1;
      let bestSpan = 4;
      for (let e = 0; e < nEdge; e++) {
        const span = hi[e]! - lo[e]!;
        if (span > 0 && span < bestSpan) {
          bestSpan = span;
          pick = e;
          if (span === 1) break;
        }
      }

      if (pick < 0) {
        const sol: BridgeCount[] = new Array<BridgeCount>(nEdge);
        for (let e = 0; e < nEdge; e++) sol[e] = lo[e]! as BridgeCount;
        if (isConnected(nIsl, edges, sol)) {
          solutions++;
          if (!firstSol) firstSol = sol;
        }
        undo(mark);
        return;
      }

      const start = hi[pick]!;
      const end = lo[pick]!;
      for (let v = start; v >= end; v--) {
        if (solutions >= limit || nodes >= nodeLimit) break;
        const m = trail.length;
        if (tighten(pick, v, v)) search();
        undo(m);
      }

      undo(mark);
    }

    // A drawn bridge is a lower bound. A single bridge may still become a pair.
    if (bounds) {
      for (const { id } of edges) {
        const cap = bounds.maximum?.edgeId === id ? bounds.maximum.value : 2;
        if (!tighten(id, bounds.minimum[id]!, cap)) return { count: 0, solution: null, truncated: false };
      }
    }
    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function tryBuildCandidate(
    w: number,
    h: number,
    targetIslands: number,
    extraProb: number,
    rng: () => number
  ): Puzzle | null {
    // occ: 0 empty, 1 island, 2 bridge
    const occ = new Int8Array(w * h);
    const coords: { r: number; c: number }[] = [];
    const rawBridges: { a: number; b: number; count: 1 | 2 }[] = [];

    const sr = PuzzleCore.randInt(rng, 1, h - 2);
    const sc = PuzzleCore.randInt(rng, 1, w - 2);
    occ[sr * w + sc] = 1;
    coords.push({ r: sr, c: sc });

    function hasAdjIsland(r: number, c: number): boolean {
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w && occ[nr * w + nc] === 1) return true;
      }
      return false;
    }

    let failures = 0;
    while (coords.length < targetIslands && failures < 160) {
      const baseId = Math.floor(rng() * coords.length);
      const base = coords[baseId]!;
      const dirs = PuzzleCore.shuffle(PuzzleCore.DIRS4.slice(), rng);
      let placed = false;

      for (const [dr, dc] of dirs) {
        const cands: number[] = [];
        for (let step = 2; step < Math.max(w, h); step++) {
          const nr = base.r + dr * step;
          const nc = base.c + dc * step;
          if (nr < 0 || nr >= h || nc < 0 || nc >= w) break;
          // Check intermediate cell immediately before (nr, nc)
          const prevR = base.r + dr * (step - 1);
          const prevC = base.c + dc * (step - 1);
          if (occ[prevR * w + prevC] !== 0) break;
          if (occ[nr * w + nc] !== 0) break;
          if (!hasAdjIsland(nr, nc)) cands.push(step);
        }
        if (cands.length === 0) continue;
        // Prefer shorter/medium jumps for denser, richer graphs
        const pickIdx = Math.min(cands.length - 1, Math.floor(rng() * rng() * cands.length));
        const dist = cands[pickIdx]!;
        const nr = base.r + dr * dist;
        const nc = base.c + dc * dist;
        for (let s = 1; s < dist; s++) {
          occ[(base.r + dr * s) * w + (base.c + dc * s)] = 2;
        }
        occ[nr * w + nc] = 1;
        const newId = coords.length;
        coords.push({ r: nr, c: nc });
        rawBridges.push({ a: baseId, b: newId, count: rng() < 0.48 ? 2 : 1 });
        placed = true;
        break;
      }

      if (!placed) failures++;
    }

    if (coords.length < Math.max(6, Math.floor(targetIslands * 0.78))) return null;

    // Build full visibility graph
    const tempIslands: Island[] = coords.map((pt, id) => ({ id, r: pt.r, c: pt.c, req: 0 }));
    const { edges, crosses } = buildGraph(w, h, tempIslands);
    const sol = new Array<BridgeCount>(edges.length).fill(0);

    // Map tree bridges into sol
    for (const rb of rawBridges) {
      const eid = edges.findIndex(e => (e.a === rb.a && e.b === rb.b) || (e.a === rb.b && e.b === rb.a));
      if (eid < 0) return null;
      sol[eid] = rb.count;
    }

    // Add extra non-crossing bridges for cycles
    const edgeOrder = edges.map(e => e.id);
    PuzzleCore.shuffle(edgeOrder, rng);
    for (const eid of edgeOrder) {
      if (sol[eid] !== 0) continue;
      if (rng() > extraProb) continue;
      let blocked = false;
      for (const cr of crosses[eid]!) {
        if (sol[cr]! > 0) {
          blocked = true;
          break;
        }
      }
      if (!blocked) sol[eid] = rng() < 0.45 ? 2 : 1;
    }

    // Compute island degrees
    const deg = new Int32Array(coords.length);
    for (let i = 0; i < edges.length; i++) {
      const c = sol[i]!;
      if (c > 0) {
        deg[edges[i]!.a] = deg[edges[i]!.a]! + c;
        deg[edges[i]!.b] = deg[edges[i]!.b]! + c;
      }
    }

    const islands: Island[] = coords.map((pt, id) => ({ id, r: pt.r, c: pt.c, req: deg[id]! }));
    const check = countSolutions(islands, edges, crosses, 2, 16000);
    if (check.count !== 1 || check.truncated) return null;

    return {
      width: w,
      height: h,
      difficulty: 'easy',
      seed: '',
      islands,
      edges,
      crosses,
      solution: sol,
    };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 90): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const rng = PuzzleCore.createRng(`bridges:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const built = tryBuildCandidate(cfg.w, cfg.h, cfg.islands, cfg.extraProb, rng);
      if (built) {
        return { ...built, difficulty, seed };
      }
    }

    // Each top corner needs three bridges. Each lower corner can accept
    // only one, so the top edge is double and both verticals are single.
    const islands: Island[] = [
      { id: 0, r: 1, c: 1, req: 3 },
      { id: 1, r: 1, c: 5, req: 3 },
      { id: 2, r: 5, c: 1, req: 1 },
      { id: 3, r: 5, c: 5, req: 1 },
    ];
    const { edges, crosses } = buildGraph(cfg.w, cfg.h, islands);
    const res = countSolutions(islands, edges, crosses, 2);
    return {
      width: cfg.w,
      height: cfg.h,
      difficulty,
      seed,
      islands,
      edges,
      crosses,
      solution: res.solution ?? new Array<BridgeCount>(edges.length).fill(0),
    };
  }

  export function evaluate(puzzle: Puzzle, bridges: readonly BridgeCount[]): Status {
    const nIsl = puzzle.islands.length;
    const islandDeg = new Array<number>(nIsl).fill(0);
    const islandState = new Array<0 | 1 | 2>(nIsl).fill(0);

    let totalBridges = 0;
    const targetBridges = puzzle.islands.reduce((sum, island) => sum + island.req, 0) / 2;
    for (let i = 0; i < puzzle.edges.length; i++) {
      const c = bridges[i]!;
      totalBridges += c;
      if (c > 0) {
        const e = puzzle.edges[i]!;
        islandDeg[e.a] = islandDeg[e.a]! + c;
        islandDeg[e.b] = islandDeg[e.b]! + c;
      }
    }

    let errorCount = 0;
    let allSatisfied = true;
    for (let i = 0; i < nIsl; i++) {
      const deg = islandDeg[i]!;
      const req = puzzle.islands[i]!.req;
      if (deg > req) {
        islandState[i] = 2;
        errorCount++;
        allSatisfied = false;
      } else if (deg === req) {
        islandState[i] = 1;
      } else {
        islandState[i] = 0;
        allSatisfied = false;
      }
    }

    // Check any crossing bridges
    for (let i = 0; i < puzzle.edges.length; i++) {
      if (bridges[i]! > 0) {
        for (const cr of puzzle.crosses[i]!) {
          if (cr > i && bridges[cr]! > 0) errorCount++;
        }
      }
    }

    const connected = isConnected(nIsl, puzzle.edges, bridges);
    const solved = errorCount === 0 && allSatisfied && connected;
    return { islandDeg, islandState, totalBridges, targetBridges, connected, errorCount, solved };
  }

  export function explain(game: Game): ExplainedHint | null {
    if (game.won) return null;
    const { width: w, islands, edges, crosses } = game.puzzle;
    const { bridges } = game;
    const t = hintText;
    const name = (i: number) => CountHints.cell(w, islands[i]!.r * w + islands[i]!.c);
    const channel = (i: number) => name(edges[i]!.a) + '–' + name(edges[i]!.b);
    const around = (i: number) => edges.filter(e => e.a === i || e.b === i).map(e => e.id);
    const solve = (bounds?: Bounds) => countSolutions(islands, edges, crosses, 1, 24000, bounds);
    const current = solve({ minimum: bridges });
    if (current.truncated) return null;
    const witness = current.solution ?? solve().solution;
    if (!witness) return null;
    const totals = (a: number, b: number) => [a, b].map(i =>
      name(i) + '  ' + around(i).map(j => witness[j]).join(' + ') + ' = ' + islands[i]!.req);
    const rules = t('逐通道试排 0、1、2 座桥，须满足每岛数字、桥不交叉且全图连通。',
      '逐通道試排 0、1、2 座橋，須滿足每島數字、橋不交叉且全圖連通。',
      'Test 0, 1 or 2 bridges per channel. Meet all island totals, avoid crossings and connect all islands.',
      '各経路に 0・1・2 本を試し、島の数字を満たし、交差せず全島をつなぐ配置を調べます。');

    if (current.count) {
      const free = islands.map(({ id, req }) => req - around(id).reduce((sum, i) => sum + bridges[i]!, 0));
      const cap = edges.map(({ id, a, b }) => game.isBlocked(id) ? 0 : Math.min(2 - bridges[id]!, free[a]!, free[b]!));
      for (const { id, req } of islands) {
        const group = around(id);
        for (const edgeId of group) {
          const others = group.filter(i => i !== edgeId);
          const max = others.reduce((sum, i) => sum + cap[i]!, 0);
          const minimum = free[id]! - max;
          if (minimum <= 0) continue;
          const limits = others.map(i => channel(i) + ' ≤ ' + cap[i]).join(', ');
          const reason = [
            name(id) + ' (' + req + ')' + t(' 还缺 ', ' 還缺 ', ' still needs ', ' の不足 ') + free[id],
            t('其他通道最多还能补 ', '其他通道最多還能補 ', 'Other channels can add at most ', '他の経路に追加できる上限は ') +
              max + (limits ? ' (' + limits + ')' : ''),
            channel(edgeId) + t(' 至少补 ', ' 至少補 ', ' must add at least ', ' に最低限追加 ') + free[id] + ' − ' + max + ' = ' + minimum,
          ].join('\n');
          return { edgeId, target: (bridges[edgeId]! + minimum) as BridgeCount, minimum, reason, kind: 'rule' };
        }
      }
    }

    // With inconsistent marks, test an excess in isolation so another mistake
    // cannot be used as evidence against this channel. Otherwise try a lower cap.
    let example: ExplainedHint | null = null;
    for (const { id: edgeId, a, b } of edges) {
      const value = bridges[edgeId]!;
      const target = witness[edgeId]!;
      if (current.count ? target <= value : target >= value) continue;
      if (current.count) {
        for (let lower = target; lower > value; lower--) {
          const trial = solve({ minimum: bridges, maximum: { edgeId, value: (lower - 1) as BridgeCount } });
          if (trial.count || trial.truncated) continue;
          const reason = t('保留已有桥梁，假设 ', '保留已有橋梁，假設 ', 'Keep the existing bridges and assume ', '既存の橋を保ち、仮定 ') +
            channel(edgeId) + ' ≤ ' + (lower - 1) + '\n' + rules + '\n' +
            t('可行布局为 0，因此至少要 ', '可行佈局為 0，因此至少要 ', 'No layout survives. The lower bound is ', '配置は 0 通りなので、最低本数は ') + lower +
            '\n' + t('可行布局中两端的桥数', '可行佈局中兩端的橋數', 'Endpoint totals in a feasible layout', '可能な配置での両端の本数') +
            '\n' + totals(a, b).join('\n');
          return { edgeId, target: lower as BridgeCount, minimum: lower - value, reason, kind: 'contradiction' };
        }
      } else {
        const minimum = new Array<BridgeCount>(edges.length).fill(0);
        for (let upper = target; upper < value; upper++) {
          minimum[edgeId] = (upper + 1) as BridgeCount;
          const trial = solve({ minimum });
          if (trial.count || trial.truncated) continue;
          const reason = t('只按题面，假设 ', '只按題面，假設 ', 'From the clues alone, assume ', '問題の条件だけで仮定 ') +
            channel(edgeId) + ' ≥ ' + (upper + 1) + '\n' + rules + '\n' +
            t('可行布局为 0，因此最多允许 ', '可行佈局為 0，因此最多允許 ', 'No layout survives. The upper bound is ', '配置は 0 通りなので、上限は ') + upper;
          return { edgeId, target: upper as BridgeCount, minimum: 0, reason, kind: 'contradiction' };
        }
      }
      if (!example) {
        const intro = current.count
          ? t('一种可行布局，未证明此步唯一。', '一種可行佈局，未證明此步唯一。',
            'One possible layout. This move is not proven necessary.', '可能な配置の一例です。この手が必須とは限りません。')
          : t('已有桥梁无法共存，以下是一种修正方案。', '已有橋梁無法共存，以下是一種修正方案。',
            'The current bridges conflict. Here is one possible repair.', '現在の橋は両立しません。修正案の一例です。');
        example = { edgeId, target, minimum: 0, kind: 'example',
          reason: [intro, ...totals(a, b), channel(edgeId) + ' → ' + target].join('\n') };
      }
    }
    return example;
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly bridges: BridgeCount[];
    private readonly history: { edgeId: number; prev: BridgeCount; next: BridgeCount }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.bridges = new Array<BridgeCount>(this.puzzle.edges.length).fill(0);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.bridges);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    isBlocked(edgeId: number): boolean {
      if (edgeId < 0 || edgeId >= this.bridges.length) return true;
      for (const cr of this.puzzle.crosses[edgeId]!) {
        if (this.bridges[cr]! > 0) return true;
      }
      return false;
    }

    findEdge(a: number, b: number): number {
      return this.puzzle.edges.findIndex(e => (e.a === a && e.b === b) || (e.a === b && e.b === a));
    }

    setBridge(edgeId: number, next: BridgeCount): 'ok' | 'noop' | 'blocked' {
      if (edgeId < 0 || edgeId >= this.bridges.length) return 'noop';
      const prev = this.bridges[edgeId]!;
      if (prev === next) return 'noop';
      if (next > 0 && this.isBlocked(edgeId)) return 'blocked';
      this.bridges[edgeId] = next;
      this.history.push({ edgeId, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return 'ok';
    }

    cycleEdge(edgeId: number, dir: 1 | -1 = 1): 'ok' | 'noop' | 'blocked' {
      if (edgeId < 0 || edgeId >= this.bridges.length) return 'noop';
      const cur = this.bridges[edgeId]!;
      const next = ((cur + dir + 3) % 3) as BridgeCount;
      return this.setBridge(edgeId, next);
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.bridges[step.edgeId] = step.prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.bridges.fill(0);
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): ExplainedHint | null {
      return explain(this);
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        bridges: this.bridges.slice(),
        history: this.history.slice(-200),
      };
    }

    static restore(raw: unknown): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      if (obj.v !== 1) return null;
      const diff = obj.difficulty;
      if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard') return null;
      if (typeof obj.seed !== 'string' || !obj.seed.trim()) return null;
      if (!Array.isArray(obj.bridges)) return null;

      const game = new Game(diff, obj.seed);
      if (obj.bridges.length !== game.bridges.length) return null;
      for (let i = 0; i < obj.bridges.length; i++) {
        const b = obj.bridges[i];
        if (b !== 0 && b !== 1 && b !== 2) return null;
        game.bridges[i] = b;
      }
      if (Array.isArray(obj.history)) {
        for (const item of obj.history) {
          if (!item || typeof item !== 'object') continue;
          const h = item as Record<string, unknown>;
          if (typeof h.edgeId === 'number' && h.edgeId >= 0 && h.edgeId < game.bridges.length &&
              (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
              (h.next === 0 || h.next === 1 || h.next === 2)) {
            game.history.push({ edgeId: h.edgeId, prev: h.prev, next: h.next });
          }
        }
      }
      game.started = game.bridges.some(b => b !== 0) || game.history.length > 0;
      game.won = game.status.solved;
      return game;
    }
  }
}
