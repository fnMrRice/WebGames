namespace Signpost {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Direction index 0..7 into PuzzleCore.DIRS8, or -1 for the goal cell */
  export type Dir = -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly dirs: readonly Dir[];
    readonly givens: readonly number[]; // 0 = unknown, 1..N = fixed position
    readonly solutionOrder: readonly number[]; // solutionOrder[step 0..N-1] = cell index
    readonly solutionNext: readonly number[];  // solutionNext[cell] = next cell index (-1 for goal)
  }

  export interface Hint {
    readonly from: number;
    readonly to: number;
    readonly action: 'link' | 'unlink';
  }

  interface Restrictions {
    next: readonly number[];
    edge?: { from: number; to: number; on: boolean };
  }

  export interface ExplainedHint extends Hint {
    index: number;
    on: boolean;
    reason: string;
    kind: 'rule' | 'contradiction' | 'example';
  }

  export interface Status {
    readonly inferredNum: readonly number[]; // 0 if not anchored, else 1..N
    readonly chainId: readonly number[];     // connected chain id for color coding
    readonly linkedCount: number;
    readonly targetLinks: number;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly next: readonly number[]; // -1 if unlinked
    readonly history: readonly (readonly number[])[];
  }

  const SIZES: Record<Difficulty, { w: number; h: number; anchorKeep: number }> = {
    easy:   { w: 4, h: 4, anchorKeep: 0.35 },
    medium: { w: 5, h: 5, anchorKeep: 0.34 },
    hard:   { w: 5, h: 5, anchorKeep: 0.22 },
  };

  export function rayTargets(w: number, h: number, idx: number, dir: Dir): number[] {
    if (dir < 0) return [];
    const [dr, dc] = PuzzleCore.DIRS8[dir]!;
    const out: number[] = [];
    let r = Math.floor(idx / w) + dr;
    let c = (idx % w) + dc;
    while (r >= 0 && r < h && c >= 0 && c < w) {
      out.push(r * w + c);
      r += dr;
      c += dc;
    }
    return out;
  }

  export function isOnRay(w: number, _h: number, from: number, dir: Dir, to: number): boolean {
    if (dir < 0 || from === to) return false;
    const [dr, dc] = PuzzleCore.DIRS8[dir]!;
    const fr = Math.floor(from / w);
    const fc = from % w;
    const tr = Math.floor(to / w);
    const tc = to % w;
    const diffR = tr - fr;
    const diffC = tc - fc;
    if (dr === 0 && diffR !== 0) return false;
    if (dc === 0 && diffC !== 0) return false;
    const kr = dr === 0 ? 0 : diffR / dr;
    const kc = dc === 0 ? 0 : diffC / dc;
    if (dr !== 0 && (kr <= 0 || !Number.isInteger(kr))) return false;
    if (dc !== 0 && (kc <= 0 || !Number.isInteger(kc))) return false;
    if (dr !== 0 && dc !== 0 && kr !== kc) return false;
    return true;
  }

  function dirBetween(w: number, from: number, to: number): Dir {
    const dr = Math.sign(Math.floor(to / w) - Math.floor(from / w));
    const dc = Math.sign((to % w) - (from % w));
    for (let d = 0; d < 8; d++) {
      if (PuzzleCore.DIRS8[d]![0] === dr && PuzzleCore.DIRS8[d]![1] === dc) return d as Dir;
    }
    return -1;
  }

  function randomHamiltonianChain(w: number, h: number, rng: () => number): number[] | null {
    const n = w * h;
    // Precompute all cells visible along any of the 8 directions from each cell
    const adj: number[][] = Array.from({ length: n }, (_, i) => {
      const list: number[] = [];
      for (let d = 0; d < 8; d++) {
        for (const t of rayTargets(w, h, i, d as Dir)) list.push(t);
      }
      return list;
    });

    const visited = new Uint8Array(n);
    const path = new Array<number>(n);
    const start = Math.floor(rng() * n);
    visited[start] = 1;
    path[0] = start;
    let steps = 0;

    function dfs(depth: number): boolean {
      if (depth === n) return true;
      if (++steps > 6000) return false;
      const cur = path[depth - 1]!;
      const cands: { id: number; deg: number; rnd: number }[] = [];
      for (const nb of adj[cur]!) {
        if (visited[nb]) continue;
        let deg = 0;
        for (const nb2 of adj[nb]!) if (!visited[nb2]) deg++;
        cands.push({ id: nb, deg, rnd: rng() });
      }
      // Warnsdorff + randomness for lively paths
      cands.sort((a, b) => (a.deg - b.deg) || (a.rnd - b.rnd));
      for (const c of cands) {
        visited[c.id] = 1;
        path[depth] = c.id;
        if (dfs(depth + 1)) return true;
        visited[c.id] = 0;
      }
      return false;
    }

    return dfs(1) ? path : null;
  }

  export function countSolutions(
    w: number,
    h: number,
    dirs: readonly Dir[],
    givens: readonly number[],
    limit = 2,
    nodeLimit = 22000,
    restrictions?: Restrictions,
  ): { count: number; solution: number[] | null; truncated: boolean } {
    const n = w * h;
    const outTargets: number[][] = Array.from({ length: n }, (_, i) => rayTargets(w, h, i, dirs[i]!));
    // Filter before either branch of the search, including fixed-number steps.
    if (restrictions) {
      const { next, edge } = restrictions;
      for (let from = 0; from < n; from++) {
        const target = next[from]!;
        outTargets[from] = outTargets[from]!.filter(to =>
          (target < 0 || to === target) && (edge?.from !== from || (to === edge.to) === edge.on));
      }
    }
    const fixedCellOfNum = new Int32Array(n + 1).fill(-1);
    for (let i = 0; i < n; i++) {
      const g = givens[i]!;
      if (g > 0) {
        if (fixedCellOfNum[g] !== -1) return { count: 0, solution: null, truncated: false };
        fixedCellOfNum[g] = i;
      }
    }

    const startCell = fixedCellOfNum[1]!;
    if (startCell < 0) return { count: 0, solution: null, truncated: false };
    const goal = fixedCellOfNum[n]!;
    if (restrictions && goal >= 0 && (restrictions.next[goal]! >= 0 ||
        (restrictions.edge?.from === goal && restrictions.edge.on))) {
      return { count: 0, solution: null, truncated: false };
    }

    const visited = new Uint8Array(n);
    const order = new Array<number>(n);
    visited[startCell] = 1;
    order[0] = startCell;

    let solutions = 0;
    let firstSol: number[] | null = null;
    let nodes = 0;

    function search(step: number) {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      if (step === n) {
        solutions++;
        if (!firstSol) firstSol = order.slice();
        return;
      }

      const cur = order[step - 1]!;
      const nextNum = step + 1;
      const forced = fixedCellOfNum[nextNum]!;
      const targets = outTargets[cur]!;

      if (forced >= 0) {
        if (!visited[forced] && targets.includes(forced)) {
          visited[forced] = 1;
          order[step] = forced;
          search(step + 1);
          visited[forced] = 0;
        }
        return;
      }

      for (let i = 0; i < targets.length; i++) {
        if (solutions >= limit || nodes >= nodeLimit) break;
        const nb = targets[i]!;
        if (visited[nb]) continue;
        if (givens[nb]! > 0 && givens[nb] !== nextNum) continue;
        visited[nb] = 1;
        order[step] = nb;
        search(step + 1);
        visited[nb] = 0;
      }
    }

    search(1);
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 50): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const w = cfg.w;
    const h = cfg.h;
    const n = w * h;
    const rng = PuzzleCore.createRng(`signpost:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const path = randomHamiltonianChain(w, h, rng);
      if (!path) continue;

      const dirs = new Array<Dir>(n).fill(-1);
      const solutionNext = new Array<number>(n).fill(-1);
      for (let step = 0; step < n - 1; step++) {
        const a = path[step]!;
        const b = path[step + 1]!;
        dirs[a] = dirBetween(w, a, b);
        solutionNext[a] = b;
      }

      // Start with all numbers given, then prune interior anchors while preserving unique solution
      const givens = new Array<number>(n).fill(0);
      for (let step = 0; step < n; step++) givens[path[step]!] = step + 1;

      const interiorSteps = Array.from({ length: n - 2 }, (_, i) => i + 1);
      PuzzleCore.shuffle(interiorSteps, rng);
      const minKeep = Math.max(2, Math.round(n * cfg.anchorKeep));
      let kept = n;

      for (const step of interiorSteps) {
        if (kept <= minKeep) break;
        const cell = path[step]!;
        const saved = givens[cell]!;
        givens[cell] = 0;
        const res = countSolutions(w, h, dirs, givens, 2, 12000);
        if (res.count === 1 && !res.truncated) {
          kept--;
        } else {
          givens[cell] = saved;
        }
      }

      const finalCheck = countSolutions(w, h, dirs, givens, 2, 16000);
      if (finalCheck.count === 1 && !finalCheck.truncated) {
        return { width: w, height: h, difficulty, seed, dirs, givens, solutionOrder: path, solutionNext };
      }
    }

    // Guaranteed unique snake fallback
    const path: number[] = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) path.push(r * w + (r % 2 === 0 ? c : w - 1 - c));
    }
    const dirs = new Array<Dir>(n).fill(-1);
    const solutionNext = new Array<number>(n).fill(-1);
    const givens = new Array<number>(n).fill(0);
    for (let step = 0; step < n; step++) {
      givens[path[step]!] = step + 1;
      if (step + 1 < n) {
        dirs[path[step]!] = dirBetween(w, path[step]!, path[step + 1]!);
        solutionNext[path[step]!] = path[step + 1]!;
      }
    }
    return { width: w, height: h, difficulty, seed, dirs, givens, solutionOrder: path, solutionNext };
  }

  export function evaluate(puzzle: Puzzle, next: readonly number[]): Status {
    const n = puzzle.width * puzzle.height;
    const prev = new Int32Array(n).fill(-1);
    let linkedCount = 0;
    let errorCount = 0;

    for (let i = 0; i < n; i++) {
      const to = next[i]!;
      if (to >= 0) {
        linkedCount++;
        if (prev[to] !== -1 || !isOnRay(puzzle.width, puzzle.height, i, puzzle.dirs[i]!, to)) {
          errorCount++;
        }
        prev[to] = i;
      }
    }

    // Trace chains and infer numbers from any anchor in each chain
    const inferredNum = new Array<number>(n).fill(0);
    const chainId = new Array<number>(n).fill(-1);
    const visited = new Uint8Array(n);
    let nextCid = 0;

    for (let i = 0; i < n; i++) {
      if (prev[i] !== -1 || visited[i]) continue;
      // Walk forward from chain head
      const chain: number[] = [];
      let cur = i;
      while (cur >= 0 && !visited[cur]) {
        visited[cur] = 1;
        chain.push(cur);
        cur = next[cur]!;
      }
      if (cur >= 0) errorCount++; // cycle!

      const cid = chain.length > 1 ? nextCid++ : -1;
      let baseOffset: number | null = null;
      let conflict = false;
      for (let pos = 0; pos < chain.length; pos++) {
        const cell = chain[pos]!;
        chainId[cell] = cid;
        const g = puzzle.givens[cell]!;
        if (g > 0) {
          const offset = g - pos;
          if (baseOffset === null) baseOffset = offset;
          else if (baseOffset !== offset) conflict = true;
        }
      }
      if (conflict) errorCount++;
      if (baseOffset !== null && !conflict) {
        for (let pos = 0; pos < chain.length; pos++) {
          const num = baseOffset + pos;
          if (num < 1 || num > n) { errorCount++; break; }
          inferredNum[chain[pos]!] = num;
        }
      }
    }

    // Any unvisited cells belong to pure cycles
    for (let i = 0; i < n; i++) if (!visited[i]) errorCount++;

    const solved =
      linkedCount === n - 1 &&
      errorCount === 0 &&
      inferredNum.every((num, idx) => num >= 1 && num <= n && (puzzle.givens[idx] === 0 || puzzle.givens[idx] === num));

    return { inferredNum, chainId, linkedCount, targetLinks: n - 1, errorCount, solved };
  }

  export function explain(game: Game): ExplainedHint | null {
    if (game.won) return null;
    const { width: w, height: h, dirs, givens } = game.puzzle;
    const solve = (r?: Restrictions) => countSolutions(w, h, dirs, givens, 1, 22000, r);
    const current = solve({ next: game.next });
    if (current.truncated) return null;
    // A compatible completion guides which edges to investigate. It cannot
    // establish necessity, which requires a rule or a failed opposite search.
    const order = current.solution ?? solve().solution;
    if (!order) return null;
    const next = new Array<number>(w * h).fill(-1);
    for (let i = 1; i < order.length; i++) next[order[i - 1]!] = order[i]!;
    const name = (i: number) => CountHints.cell(w, i);
    const t = hintText;
    const links = dirs.flatMap((dir, from) => rayTargets(w, h, from, dir).map(to => ({ from, to })));
    const names = links.map(({ from, to }) => name(from) + ' → ' + name(to));
    const m = new CountHints.Model(names, links.map(({ from, to }) => game.next[from] === to ? 1 : 0));
    links.forEach(({ from, to }, i) => {
      // The search above verified that all current links can coexist.
      if (current.count && game.next[from] === to) {
        m.add(names[i] + t(' 保留已有连线', ' 保留已有連線', ' keep existing link', ' 既存の線を保つ'), [i], 1);
      }
      const a = givens[from]!, b = givens[to]!;
      if (b === 1 || (a && b && b !== a + 1) || (a && !b && givens.includes(a + 1)) || (b && !a && givens.includes(b - 1))) {
        m.add(names[i] + ' (' + (a || '?') + ' → ' + (b || '?') + ')' + t(' 与已知编号顺序冲突，连线', ' 與已知編號順序衝突，連線',
          ' conflicts with consecutive givens, links', ' 既知の番号と連続しない、線'), [i], 0);
      }
    });
    const all = CountHints.ids(links.length);
    givens.forEach((v, i) => {
      if (v !== w*h) m.add(name(i) + t(' 箭头方向的后继', ' 箭頭方向的後繼', ' successor along arrow', ' 矢印上の次のマス'),
        all.filter(j => links[j]!.from === i), 1);
      if (v !== 1) m.add(name(i) + t(' 指向这里的前驱', ' 指向此處的前驅', ' incoming arrow', ' ここに向かう矢印'),
        all.filter(j => links[j]!.to === i), 1);
    });
    const step = current.count ? m.choose((_, on) => on) : null;
    if (step) return { ...step, ...links[step.index]!, action: 'link' };

    // When the board conflicts with the clues, test each suspect link on its
    // own. Otherwise test whether the chain can be completed without a link.
    const fixed = current.count ? game.next : new Array<number>(w * h).fill(-1);
    const action = current.count ? 'link' : 'unlink';
    let example: ExplainedHint | null = null;
    for (const [index, { from, to }] of links.entries()) {
      const on = next[from] === to;
      if (on !== Boolean(current.count) || on === (game.next[from] === to)) continue;
      const opposite = solve({ next: fixed, edge: { from, to, on: !on } });
      if (opposite.count || opposite.truncated) {
        if (!example) {
          const pos = order.indexOf(from);
          const segment = order.slice(Math.max(0, pos - 1), pos + 2).map(i => name(i) + '=' + (order.indexOf(i) + 1));
          const intro = on
            ? t('以下是可行编号的一段，尚未证明连线唯一。', '以下是可行編號的一段，尚未證明連線唯一。',
              'A possible segment. This link is not proven necessary.', '可能な番号の一例です。この線が必須とは限りません。')
            : t('已有连线无法共存。可按这段可行编号调整，修正方式未必唯一。', '已有連線無法共存。可按這段可行編號調整，修正方式未必唯一。',
              'The links conflict. This segment shows one possible repair.', '現在の線は両立しません。修正できる番号の一例です。');
          example = { index, from, to, on, action, kind: 'example', reason: intro + '\n' + segment.join(' → ') + '\n' + names[index] };
        }
        continue;
      }
      const assumption = on
        ? t('保留已有连线，假设不连', '保留已有連線，假設不連', 'Keep the current links and forbid', '既存の線を保ち、次の線を禁止')
        : t('忽略其他标记，假设连上', '忽略其他標記，假設連上', 'Ignore the other marks and require', '他の印を無視し、次の線を仮定');
      const targets = on ? rayTargets(w, h, from, dirs[from]!).filter(i => i !== to) : [to];
      const alternatives = t('按此假设检查箭头所指的格子', '按此假設檢查箭頭所指的格子',
        'Test the arrow targets under this assumption', '仮定のもとで矢印の行き先を確認') +
        ' · ' + name(from) + ' → ' + (targets.map(name).join(', ') || '∅');
      const rule = t('从 1 沿箭头依次编号，每格只走一次，且须满足所有已知编号。',
        '從 1 沿箭頭依序編號，每格只走一次，且須滿足所有已知編號。',
        'Start at 1, follow arrows, visit every cell once and respect every given number.',
        '1 から矢印に従い、指定された番号を守って全マスを一度ずつ通ります。');
      const result = on
        ? t('可行路径为 0 条，所以必须连上。','可行路徑為 0 條，所以必須連上。','No path survives. This link is required.','経路は 0 通りなので、この線は必須です。')
        : t('可行路径为 0 条，所以必须断开。','可行路徑為 0 條，所以必須斷開。','No path survives. Remove this link.','経路は 0 通りなので、この線を外します。');
      return { index, from, to, on, action, kind: 'contradiction',
        reason: [assumption + ' ' + names[index], alternatives, rule, result].join('\n') };
    }
    return example;
  }

  export class Game {
    readonly puzzle: Puzzle;
    next: number[];
    private readonly history: number[][] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.next = new Array<number>(this.puzzle.width * this.puzzle.height).fill(-1);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.next);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    link(from: number, to: number): boolean {
      const n = this.puzzle.width * this.puzzle.height;
      if (from < 0 || from >= n || to < 0 || to >= n || from === to) return false;
      if (!isOnRay(this.puzzle.width, this.puzzle.height, from, this.puzzle.dirs[from]!, to)) return false;
      if (this.next[from] === to) return false;
      // Prevent creating an immediate cycle
      let cur = to;
      while (cur >= 0) {
        if (cur === from) return false;
        cur = this.next[cur]!;
      }

      this.history.push(this.next.slice());
      // Remove any existing incoming edge into `to`
      for (let i = 0; i < n; i++) if (this.next[i] === to) this.next[i] = -1;
      this.next[from] = to;
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    unlink(from: number): boolean {
      if (from < 0 || from >= this.next.length || this.next[from] === -1) return false;
      this.history.push(this.next.slice());
      this.next[from] = -1;
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    undo(): boolean {
      const prev = this.history.pop();
      if (!prev) return false;
      this.next = prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.next.fill(-1);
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
        next: this.next.slice(),
        history: this.history.slice(-100),
      };
    }

    static restore(raw: unknown): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      if (obj.v !== 1) return null;
      const diff = obj.difficulty;
      if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard') return null;
      if (typeof obj.seed !== 'string' || !obj.seed.trim()) return null;
      if (!Array.isArray(obj.next)) return null;

      const game = new Game(diff, obj.seed);
      const len = game.next.length;
      if (obj.next.length !== len) return null;
      for (let i = 0; i < len; i++) {
        const v = obj.next[i];
        if (typeof v !== 'number' || !Number.isInteger(v) || v < -1 || v >= len) return null;
        game.next[i] = v;
      }
      game.started = game.next.some(v => v >= 0);
      game.won = game.status.solved;
      return game;
    }
  }
}
