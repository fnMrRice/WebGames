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

  export interface Explanation {
    readonly index: number;
    readonly on: boolean;
    readonly kind: 'rule' | 'contradiction' | 'choice';
    readonly reason: string;
  }

  export interface Hint extends Explanation {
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
    let first: number[] | null = null;
    const result = enumerate(w, h, dots, limit, nodeLimit, owners => {
      if (!first) first = Array.from(owners);
    });
    return { ...result, solution: first };
  }

  // The same search verifies generated puzzles and checks hypothetical walls.
  // A visitor may inspect the live assignment only until the next backtrack.
  function enumerate(
    w: number, h: number, dots: readonly Dot[], limit: number, nodeLimit: number,
    visit: (owners: Readonly<Int32Array>) => void,
  ): { count: number; truncated: boolean } {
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
        if (!assign(idx, dot.id)) return { count: 0, truncated: false };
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
          visit(owner);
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
    return { count: solutions, truncated: nodes >= nodeLimit && solutions < limit };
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

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 90): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const rng = PuzzleCore.createRng(`galaxies:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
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
          // A dangling wall can leave the two adjacent cells connected by a
          // detour. Such a line is not a boundary between two galaxies.
          const internalWall = q.some(j => {
            const r = Math.floor(j / w), c = j % w;
            return (c + 1 < w && cellSet.has(j + 1) && edges[vWallId(w, r, c)]) ||
              (r + 1 < h && cellSet.has(j + w) && edges[hWallId(w, h, r, c)]);
          });
          if (internalWall) { errorCount++; continue; }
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

  /** Only dots and player walls are inputs. A missing wall is undecided, not
   * a requirement that its neighbors already belong to the same galaxy. */
  export function explain(game: Game): Explanation | null {
    if (game.won || game.status.solved) return null;
    const { width: w, height: h, dots } = game.puzzle;
    const n = w * h;
    const at = (i: number) => `R${Math.floor(i / w) + 1}C${i % w + 1}`;
    const center = (id: number) => `R${(dots[id]!.dy + 1) / 2}C${(dots[id]!.dx + 1) / 2}`;
    const pair: [number, number][] = [];
    const adj: number[][] = Array.from({ length: n }, () => []);
    function connect(e: number, i: number, j: number): void {
      pair[e] = [i, j];
      adj[i]!.push(j);
      adj[j]!.push(i);
    }
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / w), c = i % w;
      if (c + 1 < w) connect(vWallId(w, r, c), i, i + 1);
      if (r + 1 < h) connect(hWallId(w, h, r, c), i, i + w);
    }
    const seeds = dots.map(d => dotSeedCells(w, h, d.dx, d.dy));
    const fixed = new Int32Array(n).fill(-1);
    for (const d of dots) for (const i of seeds[d.id]!) fixed[i] = d.id;
    const mirrors = dots.map(d => Array.from({ length: n }, (_, i) => {
      const r = d.dy - Math.floor(i / w) - 1;
      const c = d.dx - i % w - 1;
      return r < 0 || r >= h || c < 0 || c >= w ? -1 : r * w + c;
    }));
    const options = Array.from({ length: n }, (_, i) => new Set(dots.filter(({ id }) => {
      const j = mirrors[id]![i]!;
      return j >= 0 && (fixed[i] === -1 || fixed[i] === id) && (fixed[j] === -1 || fixed[j] === id);
    }).map(d => d.id)));
    const facts = options.map(() => new Set<string>());
    const premise = hintText(
      '中心覆盖的格必须归该中心。绕中心旋转 180° 后不能出界或占用别的中心。',
      '中心覆蓋的格必須歸該中心。繞中心旋轉 180° 後不能出界或佔用別的中心。',
      'Each center owns the cells it touches. A half-turn must stay inside and avoid other centers.',
      '中心に接するマスはその中心に属し、180°回転後に盤外や別の中心に重なることはできません。');
    const show = (i: number) => `${at(i)} → {${[...options[i]!].map(center).join(', ')}}`;
    const relation = (on: boolean) => on ? hintText(
      '没有共同中心，必须分开。', '沒有共同中心，必須分開。', 'No common center, so separate them.', '共通の中心がないので区切ります。')
      : hintText('只能属于同一中心，移除隔墙。', '只能屬於同一中心，移除隔牆。',
        'Both must use the same center. Remove the wall.', '同じ中心に属するため、壁を消します。');

    // A rule proved without assuming any player wall is safe even if another
    // edge was marked incorrectly. Prefer a correction and then a short proof.
    let add: Explanation | null = null;
    function localStep(): Explanation | null {
      for (const [index, [a, b]] of pair.entries()) {
        const left = options[a]!, right = options[b]!;
        const on = ![...left].some(id => right.has(id));
        if (on === game.edges[index] || (!on && (left.size !== 1 || right.size !== 1))) continue;
        const proof = new Set([premise, ...facts[a]!, ...facts[b]!, show(a), show(b), relation(on)]);
        const step: Explanation = { index, on, kind: 'rule', reason: [...proof].join('\n') };
        if (!on) return step;
        if (!add || step.reason.length < add.reason.length) add = step;
      }
      return null;
    }

    let changed: boolean;
    do {
      if (options.some(s => !s.size)) return null;
      const correction = localStep();
      if (correction) return correction;
      changed = false;
      for (const { id } of dots) {
        // A forced assignment fixes its partner. Conversely, a cell cannot
        // use a center if its partner has already lost that possibility.
        for (const [i, domain] of options.entries()) {
          if (!domain.has(id)) continue;
          const j = mirrors[id]![i]!;
          const other = options[j]!;
          if (!other.has(id)) {
            domain.delete(id);
            facts[j]!.forEach(reason => facts[i]!.add(reason));
            facts[i]!.add(`${show(j)} → ${at(i)} ↻ ${at(j)} · ` +
              hintText('排除中心 ', '排除中心 ', 'exclude center ', '中心を除外 ') + center(id));
            changed = true;
          } else if (domain.size === 1 && other.size > 1) {
            other.clear();
            other.add(id);
            facts[i]!.forEach(reason => facts[j]!.add(reason));
            facts[j]!.add(`${show(i)} → ${at(i)} ↻ ${at(j)} · ` +
              hintText('同属中心 ', '同屬中心 ', 'same center ', '同じ中心 ') + center(id));
            changed = true;
          }
        }

        // Flood only cells that can still use this center. No future move can
        // connect a cell outside that set, since candidates only disappear.
        const reached = new Set([seeds[id]![0]!]);
        for (const i of reached) for (const j of adj[i]!) if (options[j]!.has(id)) reached.add(j);
        for (const [i, domain] of options.entries()) {
          if (reached.has(i) || !domain.delete(id)) continue;
          const cells = [...reached].map(at).join(', ');
          facts[i]!.add(center(id) + hintText(' 沿候选格只能到达', ' 沿候選格只能到達',
            ' can reach only', ' から候補をたどれる範囲') + ` {${cells}} → × ${at(i)}`);
          changed = true;
        }
      }
    } while (changed);

    // A drawn wall with a common candidate might be inconsistent with the
    // other marks. Resolve that possibility before proposing another wall.
    const uncertain = pair.some(([a, b], e) => game.edges[e] && [...options[a]!].some(d => options[b]!.has(d)));
    if (add && !uncertain) return add;

    // Summarize legal partitions without storing the search tree. The closest
    // ones respect all player marks whenever a consistent continuation exists.
    const limit = 256;
    let fewest = Infinity;
    let seen = 0;
    const separated = pair.map(() => 0);
    const allSeparated = pair.map(() => 0);
    let sample: number[] = [];
    const scan = enumerate(w, h, dots, limit, 18000, owners => {
      const cuts = pair.map(([a, b]) => owners[a] !== owners[b]);
      cuts.forEach((cut, e) => { if (cut) allSeparated[e]!++; });
      const missing = cuts.filter((cut, e) => !cut && game.edges[e]).length;
      if (missing > fewest) return;
      if (missing < fewest) {
        fewest = missing;
        seen = 0;
        separated.fill(0);
        sample = Array.from(owners);
      }
      seen++;
      cuts.forEach((cut, e) => { if (cut) separated[e]!++; });
    });
    if (!seen) return add;
    if (fewest === 0 && add) return add;
    const complete = !scan.truncated && scan.count < limit;
    const on = fewest === 0;
    const matches = (e: number) => game.edges[e] !== on;
    // If the marks conflict, only call an individual removal necessary when
    // every partition rejects it, not merely the closest partition.
    const forced = complete ? separated.findIndex((count, e) =>
      matches(e) && (on ? count === seen : allSeparated[e] === 0)) : -1;
    const index = forced >= 0 ? forced : pair.findIndex(([a, b], e) =>
      matches(e) && (sample[a] !== sample[b]) === on);
    if (index < 0) return null;
    const [a, b] = pair[index]!;
    const method = hintText(
      '逐格试分中心，同时分配旋转对应格，淘汰不连通的星系。',
      '逐格試分中心，同時分配旋轉對應格，淘汰不連通的星系。',
      'Try each center with its rotated partner. Discard disconnected galaxies.',
      '各マスと回転先を同じ中心に割り当て、つながらない領域を除きます。');
    const witness = (i: number) => {
      const id = sample[i]!;
      return `${center(id)} → {${sample.flatMap((d, j) => d === id ? [at(j)] : []).join(', ')}}`;
    };
    const examples = [witness(a)];
    if (on) examples.push(witness(b));
    const action = on ? hintText('分开', '分開', 'Separate', '区切る') : hintText('合并', '合併', 'Join', 'つなぐ');
    const edge = `${action} ${at(a)} ${on ? '|' : '↔'} ${at(b)}`;
    let finding: string;
    if (forced >= 0) {
      finding = on
        ? hintText(`保留已画的墙，${seen} 个可行划分中，两格同区的有 0 个。`,
          `保留已畫的牆，${seen} 個可行劃分中，兩格同區的有 0 個。`,
          `With the drawn walls, 0 of ${seen} partitions put these cells together.`,
          `現在の壁を保つ ${seen} 通りのうち、両マスが同じ領域になるのは 0 通りです。`)
        : hintText(`全部 ${scan.count} 个可行划分中，两格分区的有 0 个。`,
          `全部 ${scan.count} 個可行劃分中，兩格分區的有 0 個。`,
          `Across all ${scan.count} partitions, none separates these cells.`,
          `全 ${scan.count} 通りのうち、両マスが別領域になるのは 0 通りです。`);
    } else {
      finding = hintText('这是可行划分的一个示例，未证明该步唯一。', '這是可行劃分的一個範例，未證明該步唯一。',
        'One valid partition. This move is not proven necessary.', '有効な領域分けの一例です。この手が必須とは限りません。');
    }
    return { index, on, kind: forced >= 0 ? 'contradiction' : 'choice',
      reason: [method, finding, ...examples, edge].join('\n') };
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
      const step = explain(this);
      return step && { ...step, edge: step.index, action: step.on ? 'add' : 'remove' };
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
