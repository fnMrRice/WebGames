namespace Tracks {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Edge mark: 0 = unknown, 1 = track, 2 = cross */
  export type EdgeMark = 0 | 1 | 2;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly start: number; // cell index on left edge (col 0)
    readonly end: number;   // cell index on bottom edge (row h-1)
    readonly rowClues: readonly number[];
    readonly colClues: readonly number[];
    readonly lockedEdges: readonly boolean[]; // pre-laid fixed track segments
    readonly solution: readonly boolean[];    // [hEdges..., vEdges...]
  }

  export interface Hint extends CountHints.Hint {
    readonly edge: number;
    readonly action: 'add' | 'remove';
  }

  export interface Status {
    readonly rowState: readonly (0 | 1 | 2)[];
    readonly colState: readonly (0 | 1 | 2)[];
    readonly cellError: readonly boolean[];
    readonly trackCount: number;
    readonly targetTracks: number;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly edges: readonly EdgeMark[];
    readonly history: readonly PuzzleCore.Stroke[];
  }

  const SIZES: Record<Difficulty, { w: number; h: number }> = {
    easy:   { w: 5, h: 5 },
    medium: { w: 6, h: 6 },
    hard:   { w: 7, h: 7 },
  };

  export function hEdgeCount(w: number, h: number): number {
    return h * (w - 1);
  }

  export function totalEdgeCount(w: number, h: number): number {
    return h * (w - 1) + (h - 1) * w;
  }

  export function hEdgeId(w: number, r: number, c: number): number {
    return r * (w - 1) + c;
  }

  export function vEdgeId(w: number, h: number, r: number, c: number): number {
    return h * (w - 1) + r * w + c;
  }

  export function edgeEndpoints(w: number, h: number, edge: number): [number, number] {
    const hc = hEdgeCount(w, h);
    if (edge < hc) {
      const r = Math.floor(edge / (w - 1));
      const c = edge % (w - 1);
      return [r * w + c, r * w + c + 1];
    }
    const idx = edge - hc;
    const r = Math.floor(idx / w);
    const c = idx % w;
    return [r * w + c, (r + 1) * w + c];
  }

  export function edgeBetween(w: number, h: number, a: number, b: number): number {
    const ra = Math.floor(a / w), ca = a % w;
    const rb = Math.floor(b / w), cb = b % w;
    if (ra === rb && Math.abs(ca - cb) === 1) return hEdgeId(w, ra, Math.min(ca, cb));
    if (ca === cb && Math.abs(ra - rb) === 1) return vEdgeId(w, h, Math.min(ra, rb), ca);
    return -1;
  }

  export function countSolutions(
    w: number,
    h: number,
    start: number,
    end: number,
    rowClues: readonly number[],
    colClues: readonly number[],
    lockedEdges: readonly boolean[],
    limit = 2,
    nodeLimit = 22000,
    forbiddenEdge = -1
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const n = w * h;
    const edgeCount = totalEdgeCount(w, h);
    const totalTargetCells = rowClues.reduce((a, b) => a + b, 0);
    const lockedList: number[] = [];
    for (let e = 0; e < edgeCount; e++) if (lockedEdges[e]) lockedList.push(e);

    const visited = new Uint8Array(n);
    const usedEdge = new Uint8Array(edgeCount);
    const rowUsed = new Int8Array(h);
    const colUsed = new Int8Array(w);

    visited[start] = 1;
    rowUsed[Math.floor(start / w)] = 1;
    colUsed[start % w] = 1;

    let solutions = 0;
    let firstSol: boolean[] | null = null;
    let nodes = 0;

    function search(cur: number, depth: number) {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      if (cur === end) {
        if (depth !== totalTargetCells) return;
        for (let r = 0; r < h; r++) if (rowUsed[r] !== rowClues[r]) return;
        for (let c = 0; c < w; c++) if (colUsed[c] !== colClues[c]) return;
        for (const le of lockedList) if (!usedEdge[le]) return;
        solutions++;
        if (!firstSol) firstSol = Array.from(usedEdge, v => v === 1);
        return;
      }

      const rem = totalTargetCells - depth;
      const dist = Math.abs(Math.floor(cur / w) - Math.floor(end / w)) + Math.abs((cur % w) - (end % w));
      if (dist > rem) return;

      const r = Math.floor(cur / w);
      const c = cur % w;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        if (solutions >= limit || nodes >= nodeLimit) break;
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        const ni = nr * w + nc;
        if (visited[ni]) continue;
        if (rowUsed[nr]! + 1 > rowClues[nr]! || colUsed[nc]! + 1 > colClues[nc]!) continue;
        const e = edgeBetween(w, h, cur, ni);
        if (e === forbiddenEdge) continue;
        visited[ni] = 1;
        usedEdge[e] = 1;
        rowUsed[nr] = rowUsed[nr]! + 1;
        colUsed[nc] = colUsed[nc]! + 1;
        search(ni, depth + 1);
        visited[ni] = 0;
        usedEdge[e] = 0;
        rowUsed[nr] = rowUsed[nr]! - 1;
        colUsed[nc] = colUsed[nc]! - 1;
      }
    }

    search(start, 1);
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function randomSelfAvoidingPath(w: number, h: number, start: number, end: number, minLen: number, maxLen: number, rng: () => number): number[] | null {
    const n = w * h;
    const vis = new Uint8Array(n);
    const path = [start];
    vis[start] = 1;
    let steps = 0;

    function dfs(cur: number): boolean {
      if (++steps > 4000) return false;
      if (cur === end) return path.length >= minLen;
      if (path.length >= maxLen) return false;
      const r = Math.floor(cur / w);
      const c = cur % w;
      const dirs = PuzzleCore.shuffle(PuzzleCore.DIRS4.slice(), rng);
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
        const ni = nr * w + nc;
        if (vis[ni]) continue;
        if (ni === end && path.length + 1 < minLen) continue;
        vis[ni] = 1;
        path.push(ni);
        if (dfs(ni)) return true;
        path.pop();
        vis[ni] = 0;
      }
      return false;
    }

    return dfs(start) ? path : null;
  }

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 90): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const w = cfg.w;
    const h = cfg.h;
    const edgeCount = totalEdgeCount(w, h);
    const rng = PuzzleCore.createRng(`tracks:${difficulty}:${seed}`);

    const minLen = Math.floor(w * h * 0.48);
    const maxLen = Math.floor(w * h * 0.72);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const startRow = PuzzleCore.randInt(rng, 0, h - 2);
      const endCol = PuzzleCore.randInt(rng, 1, w - 1);
      const start = startRow * w;
      const end = (h - 1) * w + endCol;

      const path = randomSelfAvoidingPath(w, h, start, end, minLen, maxLen, rng);
      if (!path) continue;

      const rowClues = new Array<number>(h).fill(0);
      const colClues = new Array<number>(w).fill(0);
      for (const cell of path) {
        rowClues[Math.floor(cell / w)] = rowClues[Math.floor(cell / w)]! + 1;
        colClues[cell % w] = colClues[cell % w]! + 1;
      }

      const solution = new Array<boolean>(edgeCount).fill(false);
      const pathEdges: number[] = [];
      for (let i = 0; i < path.length - 1; i++) {
        const e = edgeBetween(w, h, path[i]!, path[i + 1]!);
        solution[e] = true;
        pathEdges.push(e);
      }

      const lockedEdges = new Array<boolean>(edgeCount).fill(false);
      let check = countSolutions(w, h, start, end, rowClues, colClues, lockedEdges, 2, 12000);

      // Lock up to 3 track segments if needed to guarantee uniqueness
      const candLocks = PuzzleCore.shuffle(pathEdges.slice(), rng);
      for (let k = 0; k < 3 && (check.count !== 1 || check.truncated) && k < candLocks.length; k++) {
        lockedEdges[candLocks[k]!] = true;
        check = countSolutions(w, h, start, end, rowClues, colClues, lockedEdges, 2, 12000);
      }

      if (check.count === 1 && !check.truncated) {
        return { width: w, height: h, difficulty, seed, start, end, rowClues, colClues, lockedEdges, solution };
      }
    }

    // Guaranteed unique L-shaped fallback
    const start = 0;
    const end = (h - 1) * w + (w - 1);
    const path: number[] = [];
    for (let c = 0; c < w; c++) path.push(c);
    for (let r = 1; r < h; r++) path.push(r * w + (w - 1));
    const rowClues = new Array<number>(h).fill(0);
    const colClues = new Array<number>(w).fill(0);
    for (const cell of path) {
      rowClues[Math.floor(cell / w)] = rowClues[Math.floor(cell / w)]! + 1;
      colClues[cell % w] = colClues[cell % w]! + 1;
    }
    const solution = new Array<boolean>(edgeCount).fill(false);
    for (let i = 0; i < path.length - 1; i++) solution[edgeBetween(w, h, path[i]!, path[i + 1]!)] = true;
    const lockedEdges = new Array<boolean>(edgeCount).fill(false);
    return { width: w, height: h, difficulty, seed, start, end, rowClues, colClues, lockedEdges, solution };
  }

  export function evaluate(puzzle: Puzzle, edges: readonly EdgeMark[]): Status {
    const { width: w, height: h, start, end, rowClues, colClues, solution } = puzzle;
    const n = w * h;
    const edgeCount = totalEdgeCount(w, h);
    const deg = new Int8Array(n);
    const adj: number[][] = Array.from({ length: n }, () => []);
    let trackCount = 0;
    let targetTracks = 0;

    for (let e = 0; e < edgeCount; e++) {
      if (solution[e]) targetTracks++;
      if (edges[e] === 1) {
        trackCount++;
        const [a, b] = edgeEndpoints(w, h, e);
        deg[a] = deg[a]! + 1;
        deg[b] = deg[b]! + 1;
        adj[a]!.push(b);
        adj[b]!.push(a);
      }
    }

    const cellError = new Array<boolean>(n).fill(false);
    let errorCount = 0;
    for (let i = 0; i < n; i++) {
      const maxDeg = i === start || i === end ? 1 : 2;
      if (deg[i]! > maxDeg) {
        cellError[i] = true;
        errorCount++;
      }
    }

    const hasTrack = (i: number) => i === start || i === end || deg[i]! > 0;
    const rowState = new Array<0 | 1 | 2>(h).fill(0);
    const colState = new Array<0 | 1 | 2>(w).fill(0);
    let cluesOk = true;

    for (let r = 0; r < h; r++) {
      let cnt = 0;
      for (let c = 0; c < w; c++) if (hasTrack(r * w + c)) cnt++;
      if (cnt > rowClues[r]!) { rowState[r] = 2; errorCount++; cluesOk = false; }
      else if (cnt === rowClues[r]!) rowState[r] = 1;
      else cluesOk = false;
    }
    for (let c = 0; c < w; c++) {
      let cnt = 0;
      for (let r = 0; r < h; r++) if (hasTrack(r * w + c)) cnt++;
      if (cnt > colClues[c]!) { colState[c] = 2; errorCount++; cluesOk = false; }
      else if (cnt === colClues[c]!) colState[c] = 1;
      else cluesOk = false;
    }

    // Verify single simple path from start to end using all drawn edges
    let singlePath = false;
    if (errorCount === 0 && cluesOk && deg[start] === 1 && deg[end] === 1) {
      const vis = new Uint8Array(n);
      let cur = start;
      let prev = -1;
      let steps = 0;
      while (cur >= 0) {
        vis[cur] = 1;
        if (cur === end) break;
        const nexts = adj[cur]!.filter(nb => nb !== prev);
        if (nexts.length !== 1) break;
        prev = cur;
        cur = nexts[0]!;
        if (vis[cur]) break;
        steps++;
      }
      singlePath = cur === end && steps === trackCount;
    }

    const solved = singlePath && cluesOk && errorCount === 0;
    return { rowState, colState, cellError, trackCount, targetTracks, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly edges: EdgeMark[];
    private readonly history = new PuzzleCore.StrokeHistory();
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.edges = this.puzzle.lockedEdges.map(b => (b ? 1 : 0));
    }

    get status(): Status {
      return evaluate(this.puzzle, this.edges);
    }

    get canUndo(): boolean {
      return this.history.canUndo;
    }

    setEdge(edge: number, next: EdgeMark): boolean {
      if (edge < 0 || edge >= this.edges.length || this.puzzle.lockedEdges[edge]) return false;
      const prev = this.edges[edge]!;
      if (prev === next) return false;
      this.edges[edge] = next;
      this.history.record(edge, prev);
      if (this.history.drawing) return true;
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleTrack(edge: number): boolean {
      if (edge < 0 || edge >= this.edges.length || this.puzzle.lockedEdges[edge]) return false;
      return this.setEdge(edge, this.edges[edge] === 1 ? 0 : 1);
    }

    toggleCross(edge: number): boolean {
      if (edge < 0 || edge >= this.edges.length || this.puzzle.lockedEdges[edge]) return false;
      return this.setEdge(edge, this.edges[edge] === 2 ? 0 : 2);
    }

    beginStroke() {
      this.history.begin();
    }

    endStroke(commit: boolean): boolean {
      if (!this.history.finish(this.edges, commit)) return false;
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    undo(): boolean {
      if (!this.history.undo(this.edges)) return false;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      for (let i = 0; i < this.edges.length; i++) this.edges[i] = this.puzzle.lockedEdges[i] ? 1 : 0;
      this.history.reset();
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const h = PathHints.tracks(this, true);
      return h && { ...h, edge: h.index, action: h.on ? 'add' : 'remove' };
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        edges: this.edges.slice(),
        history: this.history.snapshot(250),
      };
    }

    static restore(raw: unknown, puzzle?: Puzzle): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      if (obj.v !== 1) return null;
      const diff = obj.difficulty;
      if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard') return null;
      if (typeof obj.seed !== 'string' || !obj.seed.trim()) return null;
      if (!Array.isArray(obj.edges)) return null;

      if (puzzle && (puzzle.difficulty !== diff || puzzle.seed !== obj.seed)) return null;
      const game = new Game(diff, obj.seed, puzzle);
      if (obj.edges.length !== game.edges.length) return null;
      for (let i = 0; i < obj.edges.length; i++) {
        const m = obj.edges[i];
        if (m !== 0 && m !== 1 && m !== 2) return null;
        if (game.puzzle.lockedEdges[i] && m !== 1) return null;
        game.edges[i] = m;
      }
      game.history.restore(obj.history, game.edges.length, edge => game.puzzle.lockedEdges[edge]!);
      game.started = game.edges.some((m, i) => m !== (game.puzzle.lockedEdges[i] ? 1 : 0));
      game.won = game.status.solved;
      return game;
    }
  }
}
