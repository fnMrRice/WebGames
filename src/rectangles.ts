namespace Rectangles {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  export interface Rect {
    readonly r1: number;
    readonly c1: number;
    readonly r2: number; // inclusive
    readonly c2: number; // inclusive
  }

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly clues: readonly number[]; // 0 = empty, >0 = target area
    readonly solution: readonly Rect[];
  }

  export interface Hint extends CountHints.Hint {
    readonly rect: Rect;
    readonly area: number;
  }

  export interface Status {
    readonly rectValid: readonly boolean[];
    readonly coveredCells: number;
    readonly totalCells: number;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly rects: readonly Rect[];
    readonly history: readonly (readonly Rect[])[];
  }

  const SIZES: Record<Difficulty, { w: number; h: number; maxArea: number }> = {
    easy:   { w: 6,  h: 6,  maxArea: 6 },
    medium: { w: 8,  h: 8,  maxArea: 8 },
    hard:   { w: 10, h: 10, maxArea: 9 },
  };

  export function rectArea(r: Rect): number {
    return (r.r2 - r.r1 + 1) * (r.c2 - r.c1 + 1);
  }

  export function rectsOverlap(a: Rect, b: Rect): boolean {
    return !(a.r2 < b.r1 || b.r2 < a.r1 || a.c2 < b.c1 || b.c2 < a.c1);
  }

  export function rectsEqual(a: Rect, b: Rect): boolean {
    return a.r1 === b.r1 && a.c1 === b.c1 && a.r2 === b.r2 && a.c2 === b.c2;
  }

  function partitionGrid(w: number, h: number, maxArea: number, rng: () => number): Rect[] {
    const out: Rect[] = [];

    function split(r1: number, c1: number, r2: number, c2: number) {
      const rw = c2 - c1 + 1;
      const rh = r2 - r1 + 1;
      const area = rw * rh;
      if (area <= maxArea && (area <= 3 || rng() < 0.42)) {
        out.push({ r1, c1, r2, c2 });
        return;
      }

      const canH = rh >= 2;
      const canV = rw >= 2;
      if (!canH && !canV) {
        out.push({ r1, c1, r2, c2 });
        return;
      }

      let horiz = canH && (!canV || (rh > rw ? rng() < 0.72 : rw > rh ? rng() < 0.28 : rng() < 0.5));
      if (horiz) {
        const cut = PuzzleCore.randInt(rng, r1, r2 - 1);
        split(r1, c1, cut, c2);
        split(cut + 1, c1, r2, c2);
      } else {
        const cut = PuzzleCore.randInt(rng, c1, c2 - 1);
        split(r1, c1, r2, cut);
        split(r1, cut + 1, r2, c2);
      }
    }

    split(0, 0, h - 1, w - 1);
    return out;
  }

  export function candidates(w: number, h: number, clues: readonly number[]) {
    const clueList: { r: number; c: number; area: number }[] = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const a = clues[r * w + c]!;
        if (a > 0) clueList.push({ r, c, area: a });
      }
    }

    // Precompute candidate rectangles for each clue (containing no other clue)
    const cands: Rect[][] = clueList.map((cl, idx) => {
      const list: Rect[] = [];
      for (let rh = 1; rh <= cl.area; rh++) {
        if (cl.area % rh !== 0) continue;
        const rw = cl.area / rh;
        if (rh > h || rw > w) continue;
        for (let r1 = Math.max(0, cl.r - rh + 1); r1 <= Math.min(cl.r, h - rh); r1++) {
          const r2 = r1 + rh - 1;
          for (let c1 = Math.max(0, cl.c - rw + 1); c1 <= Math.min(cl.c, w - rw); c1++) {
            const c2 = c1 + rw - 1;
            let other = false;
            for (let oi = 0; oi < clueList.length; oi++) {
              if (oi === idx) continue;
              const o = clueList[oi]!;
              if (o.r >= r1 && o.r <= r2 && o.c >= c1 && o.c <= c2) {
                other = true;
                break;
              }
            }
            if (!other) list.push({ r1, c1, r2, c2 });
          }
        }
      }
      return list;
    });

    return {clueList, cands};
  }

  export function countSolutions(
    w: number,
    h: number,
    clues: readonly number[],
    limit = 2,
    nodeLimit = 25000,
    assumption?: {rect:Rect; on:boolean},
  ): { count: number; solution: Rect[] | null; truncated: boolean } {
    const {clueList, cands} = candidates(w, h, clues);
    const used = new Uint8Array(w * h);
    const placed = new Uint8Array(clueList.length);
    const chosen: Rect[] = [];

    let solutions = 0;
    let firstSol: Rect[] | null = null;
    let nodes = 0;

    function fits(rect: Rect): boolean {
      for (let r = rect.r1; r <= rect.r2; r++) {
        for (let c = rect.c1; c <= rect.c2; c++) {
          if (used[r * w + c]) return false;
        }
      }
      return true;
    }

    function markRect(rect: Rect, v: 0 | 1) {
      for (let r = rect.r1; r <= rect.r2; r++) {
        for (let c = rect.c1; c <= rect.c2; c++) used[r * w + c] = v;
      }
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      // Pick unplaced clue with fewest valid candidates (MRV)
      let bestClue = -1;
      let bestOpts: Rect[] | null = null;
      let bestCount = 1e9;

      for (let i = 0; i < clueList.length; i++) {
        if (placed[i]) continue;
        const opts: Rect[] = [];
        for (const rect of cands[i]!) {
          if (assumption) {
            const same = rectsEqual(rect, assumption.rect);
            if (assumption.on ? !same && rectsOverlap(rect, assumption.rect) : same) continue;
          }
          if (fits(rect)) opts.push(rect);
        }
        if (opts.length === 0) return;
        if (opts.length < bestCount) {
          bestCount = opts.length;
          bestClue = i;
          bestOpts = opts;
          if (bestCount === 1) break;
        }
      }

      if (bestClue < 0) {
        // Confirm full board coverage
        for (let i = 0; i < w * h; i++) if (!used[i]) return;
        solutions++;
        if (!firstSol) firstSol = chosen.slice();
        return;
      }

      placed[bestClue] = 1;
      for (const rect of bestOpts!) {
        if (solutions >= limit || nodes >= nodeLimit) break;
        markRect(rect, 1);
        chosen.push(rect);
        search();
        chosen.pop();
        markRect(rect, 0);
      }
      placed[bestClue] = 0;
    }

    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string, maxAttempts = 90): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const rng = PuzzleCore.createRng(`rectangles:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const rects = partitionGrid(cfg.w, cfg.h, cfg.maxArea, rng);
      // Avoid too many 1x1 rectangles
      const ones = rects.filter(r => rectArea(r) === 1).length;
      if (ones > Math.floor(rects.length * 0.25)) continue;

      const clues = new Array<number>(cfg.w * cfg.h).fill(0);
      for (const rect of rects) {
        const rr = PuzzleCore.randInt(rng, rect.r1, rect.r2);
        const cc = PuzzleCore.randInt(rng, rect.c1, rect.c2);
        clues[rr * cfg.w + cc] = rectArea(rect);
      }

      const check = countSolutions(cfg.w, cfg.h, clues, 2, 16000);
      if (check.count === 1 && !check.truncated) {
        return { width: cfg.w, height: cfg.h, difficulty, seed, clues, solution: rects };
      }
    }

    // Fallback: deterministic unique rows of 2-cell rectangles
    const rects: Rect[] = [];
    const clues = new Array<number>(cfg.w * cfg.h).fill(0);
    for (let r = 0; r < cfg.h; r++) {
      for (let c = 0; c < cfg.w; c += 2) {
        const rect: Rect = { r1: r, c1: c, r2: r, c2: Math.min(cfg.w - 1, c + 1) };
        rects.push(rect);
        clues[r * cfg.w + c] = rectArea(rect);
      }
    }
    return { width: cfg.w, height: cfg.h, difficulty, seed, clues, solution: rects };
  }

  export function evaluate(puzzle: Puzzle, rects: readonly Rect[]): Status {
    const { width: w, height: h, clues } = puzzle;
    const totalCells = w * h;
    const covered = new Uint8Array(totalCells);
    const rectValid = new Array<boolean>(rects.length).fill(false);

    let errorCount = 0;
    for (let i = 0; i < rects.length; i++) {
      const rect = rects[i]!;
      let clueCount = 0;
      let clueVal = 0;
      let overlap = false;
      for (let r = rect.r1; r <= rect.r2; r++) {
        for (let c = rect.c1; c <= rect.c2; c++) {
          const idx = r * w + c;
          if (covered[idx]) overlap = true;
          covered[idx] = 1;
          if (clues[idx]! > 0) {
            clueCount++;
            clueVal = clues[idx]!;
          }
        }
      }
      const ok = !overlap && clueCount === 1 && clueVal === rectArea(rect);
      rectValid[i] = ok;
      if (!ok) errorCount++;
    }

    let coveredCells = 0;
    for (let i = 0; i < totalCells; i++) if (covered[i]) coveredCells++;
    const solved = coveredCells === totalCells && errorCount === 0;
    return { rectValid, coveredCells, totalCells, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    rects: Rect[] = [];
    private readonly history: Rect[][] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.rects);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    addRect(raw: Rect): boolean {
      const rect: Rect = {
        r1: Math.max(0, Math.min(raw.r1, raw.r2)),
        c1: Math.max(0, Math.min(raw.c1, raw.c2)),
        r2: Math.min(this.puzzle.height - 1, Math.max(raw.r1, raw.r2)),
        c2: Math.min(this.puzzle.width - 1, Math.max(raw.c1, raw.c2)),
      };
      // If identical rect already exists, no-op
      if (this.rects.some(r => rectsEqual(r, rect))) return false;
      this.history.push(this.rects.slice());
      this.rects = this.rects.filter(r => !rectsOverlap(r, rect));
      this.rects.push(rect);
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    removeAt(r: number, c: number): boolean {
      const idx = this.rects.findIndex(rect => r >= rect.r1 && r <= rect.r2 && c >= rect.c1 && c <= rect.c2);
      if (idx < 0) return false;
      this.history.push(this.rects.slice());
      this.rects.splice(idx, 1);
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    undo(): boolean {
      const prev = this.history.pop();
      if (!prev) return false;
      this.rects = prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.rects = [];
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      return GridHints.rectangles(this);
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        rects: this.rects.slice(),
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
      if (!Array.isArray(obj.rects)) return null;

      const game = new Game(diff, obj.seed);
      const validRect = (r: unknown): r is Rect => {
        if (!r || typeof r !== 'object') return false;
        const o = r as Record<string, unknown>;
        return typeof o.r1 === 'number' && typeof o.c1 === 'number' &&
               typeof o.r2 === 'number' && typeof o.c2 === 'number' &&
               o.r1 >= 0 && o.c1 >= 0 && o.r2 < game.puzzle.height && o.c2 < game.puzzle.width &&
               o.r1 <= o.r2 && o.c1 <= o.c2;
      };
      for (const item of obj.rects) {
        if (!validRect(item)) return null;
        game.rects.push({ r1: item.r1, c1: item.c1, r2: item.r2, c2: item.c2 });
      }
      if (Array.isArray(obj.history)) {
        for (const snap of obj.history) {
          if (Array.isArray(snap) && snap.every(validRect)) {
            game.history.push(snap.map(r => ({ r1: r.r1, c1: r.c1, r2: r.r2, c2: r.c2 })));
          }
        }
      }
      game.started = game.rects.length > 0 || game.history.length > 0;
      game.won = game.status.solved;
      return game;
    }
  }
}
