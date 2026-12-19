namespace Loopy {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Edge state: 0 = unknown, 1 = line, 2 = cross */
  export type EdgeMark = 0 | 1 | 2;

  /** Clue in cell: -1 = empty, 0..3 = exact count of loop edges around this cell */
  export type Clue = -1 | 0 | 1 | 2 | 3;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly clues: readonly Clue[];
    readonly solution: readonly boolean[]; // unified edges: [hEdges..., vEdges...]
  }

  export interface Hint {
    readonly edge: number;
    readonly action: 'line' | 'remove' | 'cross';
  }

  export interface Status {
    readonly clueState: readonly (-1 | 0 | 1 | 2)[]; // -1 none, 0 pending, 1 satisfied, 2 over/impossible
    readonly vertexError: readonly boolean[];
    readonly lineCount: number;
    readonly targetLines: number;
    readonly errorCount: number;
    readonly singleLoop: boolean;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly edges: readonly EdgeMark[];
    readonly history: readonly { edge: number; prev: EdgeMark; next: EdgeMark }[];
  }

  const SIZES: Record<Difficulty, { w: number; h: number; keepRatio: number }> = {
    easy:   { w: 5, h: 5, keepRatio: 0.56 },
    medium: { w: 7, h: 7, keepRatio: 0.48 },
    hard:   { w: 9, h: 9, keepRatio: 0.44 },
  };

  export function hEdgeCount(w: number, h: number): number {
    return w * (h + 1);
  }

  export function vEdgeCount(w: number, h: number): number {
    return (w + 1) * h;
  }

  export function totalEdgeCount(w: number, h: number): number {
    return hEdgeCount(w, h) + vEdgeCount(w, h);
  }

  export function hEdgeId(w: number, r: number, c: number): number {
    return r * w + c;
  }

  export function vEdgeId(w: number, h: number, r: number, c: number): number {
    return w * (h + 1) + r * (w + 1) + c;
  }

  export function cellEdges(w: number, h: number, r: number, c: number): [number, number, number, number] {
    return [
      hEdgeId(w, r, c),         // top
      hEdgeId(w, r + 1, c),     // bottom
      vEdgeId(w, h, r, c),      // left
      vEdgeId(w, h, r, c + 1),  // right
    ];
  }

  export function edgeEndpoints(w: number, h: number, edge: number): [number, number] {
    const hc = hEdgeCount(w, h);
    const vw = w + 1;
    if (edge < hc) {
      const r = Math.floor(edge / w);
      const c = edge % w;
      return [r * vw + c, r * vw + c + 1];
    }
    const idx = edge - hc;
    const r = Math.floor(idx / vw);
    const c = idx % vw;
    return [r * vw + c, (r + 1) * vw + c];
  }

  interface Topology {
    readonly edgeCount: number;
    readonly vertexCount: number;
    readonly vertexEdges: readonly (readonly number[])[];
    readonly cellEdgeList: readonly [number, number, number, number][];
    readonly endpoints: readonly [number, number][];
  }

  function buildTopology(w: number, h: number): Topology {
    const edgeCount = totalEdgeCount(w, h);
    const vw = w + 1;
    const vh = h + 1;
    const vertexCount = vw * vh;
    const vertexEdges: number[][] = Array.from({ length: vertexCount }, () => []);
    const endpoints: [number, number][] = new Array(edgeCount);

    for (let e = 0; e < edgeCount; e++) {
      const [u, v] = edgeEndpoints(w, h, e);
      endpoints[e] = [u, v];
      vertexEdges[u]!.push(e);
      vertexEdges[v]!.push(e);
    }

    const cellEdgeList: [number, number, number, number][] = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        cellEdgeList.push(cellEdges(w, h, r, c));
      }
    }

    return { edgeCount, vertexCount, vertexEdges, cellEdgeList, endpoints };
  }

  export function isSingleClosedLoop(w: number, h: number, onEdges: readonly boolean[]): boolean {
    const topo = buildTopology(w, h);
    const deg = new Int8Array(topo.vertexCount);
    let edgeTotal = 0;
    let startV = -1;

    for (let e = 0; e < topo.edgeCount; e++) {
      if (!onEdges[e]) continue;
      edgeTotal++;
      const [u, v] = topo.endpoints[e]!;
      deg[u] = deg[u]! + 1;
      deg[v] = deg[v]! + 1;
      if (startV < 0) startV = u;
    }

    if (edgeTotal < 4) return false;
    let activeVertices = 0;
    for (let v = 0; v < topo.vertexCount; v++) {
      if (deg[v] !== 0 && deg[v] !== 2) return false;
      if (deg[v] === 2) activeVertices++;
    }

    // Traverse from startV and confirm all active vertices are visited
    const visited = new Uint8Array(topo.vertexCount);
    const stack = [startV];
    visited[startV] = 1;
    let count = 0;
    while (stack.length > 0) {
      const cur = stack.pop()!;
      count++;
      for (const e of topo.vertexEdges[cur]!) {
        if (!onEdges[e]) continue;
        const [u, v] = topo.endpoints[e]!;
        const next = u === cur ? v : u;
        if (!visited[next]) {
          visited[next] = 1;
          stack.push(next);
        }
      }
    }
    return count === activeVertices;
  }

  export function countSolutions(
    w: number,
    h: number,
    clues: readonly Clue[],
    limit = 2,
    nodeLimit = 22000
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const topo = buildTopology(w, h);
    const state = new Int8Array(topo.edgeCount); // 0 unknown, 1 on, -1 off
    const trail: number[] = [];

    const clueCells: number[] = [];
    for (let i = 0; i < clues.length; i++) if (clues[i] !== -1) clueCells.push(i);

    let solutions = 0;
    let firstSol: boolean[] | null = null;
    let nodes = 0;

    function assign(e: number, val: 1 | -1): boolean {
      const cur = state[e]!;
      if (cur === val) return true;
      if (cur !== 0) return false;
      trail.push(e);
      state[e] = val;
      return true;
    }

    function undo(mark: number) {
      while (trail.length > mark) state[trail.pop()!] = 0;
    }

    function checkSubLoops(): 'ok' | 'complete' | 'bad' {
      const visited = new Uint8Array(topo.vertexCount);
      let loopCount = 0;
      let totalOn = 0;
      let loopOn = 0;

      for (let e = 0; e < topo.edgeCount; e++) if (state[e] === 1) totalOn++;
      if (totalOn === 0) return 'ok';

      for (let v = 0; v < topo.vertexCount; v++) {
        if (visited[v]) continue;
        let deg = 0;
        for (const e of topo.vertexEdges[v]!) if (state[e] === 1) deg++;
        if (deg === 0) continue;

        // BFS component of ON edges
        const queue = [v];
        visited[v] = 1;
        let allDeg2 = true;
        let compEdges2 = 0;
        for (let qi = 0; qi < queue.length; qi++) {
          const cur = queue[qi]!;
          let d = 0;
          for (const e of topo.vertexEdges[cur]!) {
            if (state[e] !== 1) continue;
            d++;
            const [a, b] = topo.endpoints[e]!;
            const next = a === cur ? b : a;
            if (!visited[next]) {
              visited[next] = 1;
              queue.push(next);
            }
          }
          compEdges2 += d;
          if (d !== 2) allDeg2 = false;
        }
        if (allDeg2) {
          loopCount++;
          loopOn += compEdges2 / 2;
        }
      }

      if (loopCount === 0) return 'ok';
      if (loopCount > 1) return 'bad';
      if (loopOn < totalOn) return 'bad';

      // Single closed loop covers all currently ON edges. Check if every clue is already satisfied!
      for (let i = 0; i < clueCells.length; i++) {
        const ci = clueCells[i]!;
        let on = 0;
        for (const e of topo.cellEdgeList[ci]!) if (state[e] === 1) on++;
        if (on !== clues[ci]!) return 'bad';
      }
      return 'complete';
    }

    function propagate(): 'ok' | 'complete' | 'bad' {
      let changed = true;
      while (changed) {
        changed = false;
        // Cell clues
        for (let i = 0; i < clueCells.length; i++) {
          const ci = clueCells[i]!;
          const req = clues[ci]!;
          const edges = topo.cellEdgeList[ci]!;
          let on = 0;
          let unk = 0;
          for (let j = 0; j < 4; j++) {
            const st = state[edges[j]!]!;
            if (st === 1) on++;
            else if (st === 0) unk++;
          }
          if (on > req || on + unk < req) return 'bad';
          if (unk > 0 && on === req) {
            for (let j = 0; j < 4; j++) {
              if (state[edges[j]!] === 0) {
                if (!assign(edges[j]!, -1)) return 'bad';
                changed = true;
              }
            }
          } else if (unk > 0 && on + unk === req) {
            for (let j = 0; j < 4; j++) {
              if (state[edges[j]!] === 0) {
                if (!assign(edges[j]!, 1)) return 'bad';
                changed = true;
              }
            }
          }
        }

        // Vertex degree constraints
        for (let v = 0; v < topo.vertexCount; v++) {
          const edges = topo.vertexEdges[v]!;
          let on = 0;
          let unk = 0;
          let lastUnk = -1;
          for (let j = 0; j < edges.length; j++) {
            const e = edges[j]!;
            const st = state[e]!;
            if (st === 1) on++;
            else if (st === 0) {
              unk++;
              lastUnk = e;
            }
          }
          if (on > 2) return 'bad';
          if (on === 1 && unk === 0) return 'bad';
          if (on === 2 && unk > 0) {
            for (let j = 0; j < edges.length; j++) {
              const e = edges[j]!;
              if (state[e] === 0) {
                if (!assign(e, -1)) return 'bad';
                changed = true;
              }
            }
          } else if (on === 1 && unk === 1) {
            if (!assign(lastUnk, 1)) return 'bad';
            changed = true;
          } else if (on === 0 && unk === 1) {
            if (!assign(lastUnk, -1)) return 'bad';
            changed = true;
          }
        }
      }

      return checkSubLoops();
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      const mark = trail.length;
      const status = propagate();
      if (status === 'bad') {
        undo(mark);
        return;
      }
      if (status === 'complete') {
        solutions++;
        if (!firstSol) {
          firstSol = new Array<boolean>(topo.edgeCount).fill(false);
          for (let e = 0; e < topo.edgeCount; e++) if (state[e] === 1) firstSol[e] = true;
        }
        undo(mark);
        return;
      }

      // Choose an unknown edge touching an active vertex or tight clue cell
      let pick = -1;
      for (let v = 0; v < topo.vertexCount; v++) {
        const edges = topo.vertexEdges[v]!;
        let on = 0;
        let firstUnk = -1;
        for (let j = 0; j < edges.length; j++) {
          const e = edges[j]!;
          if (state[e] === 1) on++;
          else if (state[e] === 0 && firstUnk < 0) firstUnk = e;
        }
        if (on === 1 && firstUnk >= 0) {
          pick = firstUnk;
          break;
        }
      }

      if (pick < 0) {
        let bestUnk = 5;
        for (let i = 0; i < clueCells.length; i++) {
          const ci = clueCells[i]!;
          const edges = topo.cellEdgeList[ci]!;
          let unk = 0;
          let firstUnk = -1;
          for (let j = 0; j < 4; j++) {
            if (state[edges[j]!] === 0) {
              if (firstUnk < 0) firstUnk = edges[j]!;
              unk++;
            }
          }
          if (unk > 0 && unk < bestUnk) {
            bestUnk = unk;
            pick = firstUnk;
          }
        }
      }

      if (pick < 0) {
        for (let e = 0; e < topo.edgeCount; e++) {
          if (state[e] === 0) {
            pick = e;
            break;
          }
        }
      }

      if (pick < 0) {
        undo(mark);
        return;
      }

      const m1 = trail.length;
      if (assign(pick, 1)) search();
      undo(m1);

      if (solutions < limit && nodes < nodeLimit) {
        const m2 = trail.length;
        if (assign(pick, -1)) search();
        undo(m2);
      }

      undo(mark);
    }

    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function isSimplyConnected(w: number, h: number, inside: readonly boolean[]): boolean {
    const n = w * h;
    let inCount = 0;
    let startIn = -1;
    for (let i = 0; i < n; i++) {
      if (inside[i]) {
        inCount++;
        if (startIn < 0) startIn = i;
      }
    }
    if (inCount < 2) return false;

    // 1. Inside 4-connected
    const visIn = new Uint8Array(n);
    const qIn = [startIn];
    visIn[startIn] = 1;
    for (let qi = 0; qi < qIn.length; qi++) {
      const cur = qIn[qi]!;
      const r = Math.floor(cur / w);
      const c = cur % w;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w) {
          const ni = nr * w + nc;
          if (inside[ni] && !visIn[ni]) {
            visIn[ni] = 1;
            qIn.push(ni);
          }
        }
      }
    }
    if (qIn.length !== inCount) return false;

    // 2. Outside (with 1-cell border padding) 4-connected
    const pw = w + 2;
    const ph = h + 2;
    const visOut = new Uint8Array(pw * ph);
    const qOut = [0];
    visOut[0] = 1;
    for (let qi = 0; qi < qOut.length; qi++) {
      const cur = qOut[qi]!;
      const r = Math.floor(cur / pw);
      const c = cur % pw;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < ph && nc >= 0 && nc < pw) {
          const pi = nr * pw + nc;
          if (visOut[pi]) continue;
          const isIn = nr >= 1 && nr <= h && nc >= 1 && nc <= w && inside[(nr - 1) * w + (nc - 1)];
          if (!isIn) {
            visOut[pi] = 1;
            qOut.push(pi);
          }
        }
      }
    }
    if (qOut.length !== pw * ph - inCount) return false;

    // 3. No checkerboard pinch (2x2 diagonal touch)
    for (let r = 0; r < h - 1; r++) {
      for (let c = 0; c < w - 1; c++) {
        const a = inside[r * w + c]!;
        const b = inside[r * w + c + 1]!;
        const d = inside[(r + 1) * w + c]!;
        const e = inside[(r + 1) * w + c + 1]!;
        if ((a && e && !b && !d) || (!a && !e && b && d)) return false;
      }
    }
    return true;
  }

  function boundaryFromInside(w: number, h: number, inside: readonly boolean[]): boolean[] {
    const edges = new Array<boolean>(totalEdgeCount(w, h)).fill(false);
    // Horizontal edges
    for (let r = 0; r <= h; r++) {
      for (let c = 0; c < w; c++) {
        const above = r > 0 ? inside[(r - 1) * w + c]! : false;
        const below = r < h ? inside[r * w + c]! : false;
        if (above !== below) edges[hEdgeId(w, r, c)] = true;
      }
    }
    // Vertical edges
    for (let r = 0; r < h; r++) {
      for (let c = 0; c <= w; c++) {
        const left = c > 0 ? inside[r * w + (c - 1)]! : false;
        const right = c < w ? inside[r * w + c]! : false;
        if (left !== right) edges[vEdgeId(w, h, r, c)] = true;
      }
    }
    return edges;
  }

  function buildLoopCandidate(w: number, h: number, keepRatio: number, rng: () => number): { clues: Clue[]; solution: boolean[] } | null {
    const n = w * h;
    const inside = new Array<boolean>(n).fill(false);
    const startR = PuzzleCore.randInt(rng, 1, Math.max(1, h - 2));
    const startC = PuzzleCore.randInt(rng, 1, Math.max(1, w - 2));
    inside[startR * w + startC] = true;

    const targetCells = Math.floor(n * (0.42 + rng() * 0.22));
    const steps = n * 4;
    let count = 1;

    for (let s = 0; s < steps && count < targetCells; s++) {
      // Gather candidate frontier cells
      const cands: number[] = [];
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const idx = r * w + c;
          if (inside[idx]) continue;
          let adj = false;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < h && nc >= 0 && nc < w && inside[nr * w + nc]) {
              adj = true;
              break;
            }
          }
          if (adj) cands.push(idx);
        }
      }
      if (cands.length === 0) break;
      PuzzleCore.shuffle(cands, rng);
      let added = false;
      for (const idx of cands) {
        inside[idx] = true;
        if (isSimplyConnected(w, h, inside)) {
          count++;
          added = true;
          break;
        }
        inside[idx] = false;
      }
      if (!added) break;
    }

    const solution = boundaryFromInside(w, h, inside);
    if (!isSingleClosedLoop(w, h, solution)) return null;

    const clues: Clue[] = new Array<Clue>(n).fill(-1);
    const order: number[] = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const idx = r * w + c;
        const es = cellEdges(w, h, r, c);
        let cnt = 0;
        for (const e of es) if (solution[e]) cnt++;
        clues[idx] = cnt as Clue;
        order.push(idx);
      }
    }

    // Verify full clue board is unique
    const full = countSolutions(w, h, clues, 2, 12000);
    if (full.count !== 1 || full.truncated) return null;

    // Prune clues while maintaining uniqueness
    PuzzleCore.shuffle(order, rng);
    const minKeep = Math.max(4, Math.floor(n * keepRatio));
    let kept = n;
    for (const idx of order) {
      if (kept <= minKeep) break;
      const saved = clues[idx]!;
      clues[idx] = -1;
      const res = countSolutions(w, h, clues, 2, 7000);
      if (res.count === 1 && !res.truncated) {
        kept--;
      } else {
        clues[idx] = saved;
      }
    }

    return { clues, solution };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const rng = PuzzleCore.createRng(`loopy:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 40; attempt++) {
      const built = buildLoopCandidate(cfg.w, cfg.h, cfg.keepRatio, rng);
      if (built) {
        return {
          width: cfg.w,
          height: cfg.h,
          difficulty,
          seed,
          clues: built.clues,
          solution: built.solution,
        };
      }
    }

    // Fallback: deterministic simple rectangle loop
    const inside = new Array<boolean>(cfg.w * cfg.h).fill(false);
    for (let r = 1; r < cfg.h - 1; r++) {
      for (let c = 1; c < cfg.w - 1; c++) inside[r * cfg.w + c] = true;
    }
    const solution = boundaryFromInside(cfg.w, cfg.h, inside);
    const clues: Clue[] = new Array<Clue>(cfg.w * cfg.h).fill(-1);
    for (let r = 0; r < cfg.h; r++) {
      for (let c = 0; c < cfg.w; c++) {
        let cnt = 0;
        for (const e of cellEdges(cfg.w, cfg.h, r, c)) if (solution[e]) cnt++;
        clues[r * cfg.w + c] = cnt as Clue;
      }
    }
    return { width: cfg.w, height: cfg.h, difficulty, seed, clues, solution };
  }

  export function evaluate(puzzle: Puzzle, edges: readonly EdgeMark[]): Status {
    const { width: w, height: h, clues, solution } = puzzle;
    const topo = buildTopology(w, h);
    const clueState = new Array<-1 | 0 | 1 | 2>(w * h).fill(-1);
    const vertexError = new Array<boolean>(topo.vertexCount).fill(false);

    let lineCount = 0;
    let targetLines = 0;
    const onMask = new Array<boolean>(topo.edgeCount).fill(false);
    for (let e = 0; e < topo.edgeCount; e++) {
      if (edges[e] === 1) {
        lineCount++;
        onMask[e] = true;
      }
      if (solution[e]) targetLines++;
    }

    let errorCount = 0;
    for (let v = 0; v < topo.vertexCount; v++) {
      let deg = 0;
      let unk = 0;
      for (const e of topo.vertexEdges[v]!) {
        if (edges[e] === 1) deg++;
        else if (edges[e] === 0) unk++;
      }
      if (deg > 2 || (deg === 1 && unk === 0)) {
        vertexError[v] = true;
        errorCount++;
      }
    }

    let cluesOk = true;
    for (let i = 0; i < clues.length; i++) {
      const req = clues[i]!;
      if (req === -1) continue;
      let on = 0;
      let unk = 0;
      for (const e of topo.cellEdgeList[i]!) {
        if (edges[e] === 1) on++;
        else if (edges[e] === 0) unk++;
      }
      if (on > req || on + unk < req) {
        clueState[i] = 2;
        cluesOk = false;
        errorCount++;
      } else if (on === req) {
        clueState[i] = 1;
      } else {
        clueState[i] = 0;
        cluesOk = false;
      }
    }

    const singleLoop = errorCount === 0 && isSingleClosedLoop(w, h, onMask);
    const solved = singleLoop && cluesOk;
    return { clueState, vertexError, lineCount, targetLines, errorCount, singleLoop, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly edges: EdgeMark[];
    private readonly history: { edge: number; prev: EdgeMark; next: EdgeMark }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.edges = new Array<EdgeMark>(totalEdgeCount(this.puzzle.width, this.puzzle.height)).fill(0);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.edges);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    setEdge(edge: number, next: EdgeMark): boolean {
      if (edge < 0 || edge >= this.edges.length) return false;
      const prev = this.edges[edge]!;
      if (prev === next) return false;
      this.edges[edge] = next;
      this.history.push({ edge, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleLine(edge: number): boolean {
      if (edge < 0 || edge >= this.edges.length) return false;
      return this.setEdge(edge, this.edges[edge] === 1 ? 0 : 1);
    }

    toggleCross(edge: number): boolean {
      if (edge < 0 || edge >= this.edges.length) return false;
      return this.setEdge(edge, this.edges[edge] === 2 ? 0 : 2);
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.edges[step.edge] = step.prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.edges.fill(0);
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const sol = this.puzzle.solution;
      // 1. Remove wrong line
      for (let e = 0; e < this.edges.length; e++) {
        if (this.edges[e] === 1 && !sol[e]) return { edge: e, action: 'remove' };
      }
      // 2. Add missing line (prefer near unsatisfied clue)
      const st = this.status;
      for (let r = 0; r < this.puzzle.height; r++) {
        for (let c = 0; c < this.puzzle.width; c++) {
          const ci = r * this.puzzle.width + c;
          if (this.puzzle.clues[ci]! >= 0 && st.clueState[ci] !== 1) {
            for (const e of cellEdges(this.puzzle.width, this.puzzle.height, r, c)) {
              if (sol[e] && this.edges[e] !== 1) return { edge: e, action: 'line' };
            }
          }
        }
      }
      for (let e = 0; e < this.edges.length; e++) {
        if (sol[e] && this.edges[e] !== 1) return { edge: e, action: 'line' };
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
        const m = obj.edges[i];
        if (m !== 0 && m !== 1 && m !== 2) return null;
        game.edges[i] = m;
      }
      if (Array.isArray(obj.history)) {
        for (const item of obj.history) {
          if (!item || typeof item !== 'object') continue;
          const h = item as Record<string, unknown>;
          if (typeof h.edge === 'number' && h.edge >= 0 && h.edge < game.edges.length &&
              (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
              (h.next === 0 || h.next === 1 || h.next === 2)) {
            game.history.push({ edge: h.edge, prev: h.prev, next: h.next });
          }
        }
      }
      game.started = game.edges.some(m => m !== 0) || game.history.length > 0;
      game.won = game.status.solved;
      return game;
    }
  }
}
