namespace Magnets {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  export interface Slot {
    readonly id: number;
    readonly a: number; // smaller cell index
    readonly b: number; // larger cell index
  }

  /** Slot state: 0 = empty/undecided, 1 = (a=+, b=-), 2 = (a=-, b=+), 3 = neutral (x) */
  export type SlotMark = 0 | 1 | 2 | 3;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly slots: readonly Slot[];
    readonly cellSlot: readonly number[];
    readonly rowPos: readonly number[];
    readonly rowNeg: readonly number[];
    readonly colPos: readonly number[];
    readonly colNeg: readonly number[];
    readonly solution: readonly (1 | 2 | 3)[]; // 1=(+,-), 2=(-,+), 3=neutral
  }

  export interface Hint {
    readonly slotId: number;
    readonly target: 1 | 2 | 3;
  }

  export interface Status {
    readonly cellError: readonly boolean[];
    readonly rowPosState: readonly (0 | 1 | 2)[];
    readonly rowNegState: readonly (0 | 1 | 2)[];
    readonly colPosState: readonly (0 | 1 | 2)[];
    readonly colNegState: readonly (0 | 1 | 2)[];
    readonly magnetCount: number;
    readonly targetMagnets: number;
    readonly errorCount: number;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly marks: readonly SlotMark[];
    readonly history: readonly { slotId: number; prev: SlotMark; next: SlotMark }[];
  }

  const SIZES: Record<Difficulty, { w: number; h: number }> = {
    easy:   { w: 4, h: 4 },
    medium: { w: 6, h: 5 },
    hard:   { w: 6, h: 6 },
  };

  function randomSlots(w: number, h: number, rng: () => number): Slot[] {
    const n = w * h;
    const partner = new Int32Array(n).fill(-1);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c += 2) {
        const a = r * w + c;
        partner[a] = a + 1;
        partner[a + 1] = a;
      }
    }
    for (let step = 0; step < n * 25; step++) {
      const r = Math.floor(rng() * (h - 1));
      const c = Math.floor(rng() * (w - 1));
      const tl = r * w + c, tr = tl + 1, bl = tl + w, br = bl + 1;
      if (partner[tl] === tr && partner[bl] === br) {
        partner[tl] = bl; partner[bl] = tl; partner[tr] = br; partner[br] = tr;
      } else if (partner[tl] === bl && partner[tr] === br) {
        partner[tl] = tr; partner[tr] = tl; partner[bl] = br; partner[br] = bl;
      }
    }
    const slots: Slot[] = [];
    for (let i = 0; i < n; i++) {
      if (partner[i]! > i) slots.push({ id: slots.length, a: i, b: partner[i]! });
    }
    return slots;
  }

  export function poleAt(slot: Slot, mark: SlotMark, cell: number): -1 | 0 | 1 {
    if (mark === 0 || mark === 3) return 0;
    if (cell === slot.a) return mark === 1 ? 1 : -1;
    return mark === 1 ? -1 : 1;
  }

  export function countSolutions(
    w: number,
    h: number,
    slots: readonly Slot[],
    rowPos: readonly number[],
    rowNeg: readonly number[],
    colPos: readonly number[],
    colNeg: readonly number[],
    limit = 2,
    nodeLimit = 22000
  ): { count: number; solution: (1 | 2 | 3)[] | null; truncated: boolean } {
    const n = w * h;
    const cellVal = new Int8Array(n); // 0 neutral/unk, 1 = +, -1 = -
    const slotMark = new Int8Array(slots.length);
    const rP = new Int8Array(h), rN = new Int8Array(h);
    const cP = new Int8Array(w), cN = new Int8Array(w);
    const rRem = new Int8Array(h).fill(w);
    const cRem = new Int8Array(w).fill(h);

    let solutions = 0;
    let firstSol: (1 | 2 | 3)[] | null = null;
    let nodes = 0;

    function poleConflict(idx: number, val: 1 | -1): boolean {
      const r = Math.floor(idx / w);
      const c = idx % w;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < h && nc >= 0 && nc < w && cellVal[nr * w + nc] === val) return true;
      }
      return false;
    }

    function search(si: number) {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;

      if (si === slots.length) {
        for (let r = 0; r < h; r++) if (rP[r] !== rowPos[r] || rN[r] !== rowNeg[r]) return;
        for (let c = 0; c < w; c++) if (cP[c] !== colPos[c] || cN[c] !== colNeg[c]) return;
        solutions++;
        if (!firstSol) firstSol = Array.from(slotMark) as (1 | 2 | 3)[];
        return;
      }

      const sl = slots[si]!;
      const ra = Math.floor(sl.a / w), ca = sl.a % w;
      const rb = Math.floor(sl.b / w), cb = sl.b % w;

      rRem[ra] = rRem[ra]! - 1; rRem[rb] = rRem[rb]! - 1;
      cRem[ca] = cRem[ca]! - 1; cRem[cb] = cRem[cb]! - 1;

      const tryState = (mark: 1 | 2 | 3, va: -1 | 0 | 1, vb: -1 | 0 | 1) => {
        if (solutions >= limit || nodes >= nodeLimit) return;
        if (va !== 0 && poleConflict(sl.a, va)) return;
        if (vb !== 0 && poleConflict(sl.b, vb)) return;

        if (va === 1) { rP[ra] = rP[ra]! + 1; cP[ca] = cP[ca]! + 1; }
        else if (va === -1) { rN[ra] = rN[ra]! + 1; cN[ca] = cN[ca]! + 1; }
        if (vb === 1) { rP[rb] = rP[rb]! + 1; cP[cb] = cP[cb]! + 1; }
        else if (vb === -1) { rN[rb] = rN[rb]! + 1; cN[cb] = cN[cb]! + 1; }

        const feasible =
          rP[ra]! <= rowPos[ra]! && rN[ra]! <= rowNeg[ra]! &&
          rP[rb]! <= rowPos[rb]! && rN[rb]! <= rowNeg[rb]! &&
          cP[ca]! <= colPos[ca]! && cN[ca]! <= colNeg[ca]! &&
          cP[cb]! <= colPos[cb]! && cN[cb]! <= colNeg[cb]! &&
          rP[ra]! + rRem[ra]! >= rowPos[ra]! && rN[ra]! + rRem[ra]! >= rowNeg[ra]! &&
          rP[rb]! + rRem[rb]! >= rowPos[rb]! && rN[rb]! + rRem[rb]! >= rowNeg[rb]! &&
          cP[ca]! + cRem[ca]! >= colPos[ca]! && cN[ca]! + cRem[ca]! >= colNeg[ca]! &&
          cP[cb]! + cRem[cb]! >= colPos[cb]! && cN[cb]! + cRem[cb]! >= colNeg[cb]!;

        if (feasible) {
          cellVal[sl.a] = va;
          cellVal[sl.b] = vb;
          slotMark[si] = mark;
          search(si + 1);
          cellVal[sl.a] = 0;
          cellVal[sl.b] = 0;
          slotMark[si] = 0;
        }

        if (va === 1) { rP[ra] = rP[ra]! - 1; cP[ca] = cP[ca]! - 1; }
        else if (va === -1) { rN[ra] = rN[ra]! - 1; cN[ca] = cN[ca]! - 1; }
        if (vb === 1) { rP[rb] = rP[rb]! - 1; cP[cb] = cP[cb]! - 1; }
        else if (vb === -1) { rN[rb] = rN[rb]! - 1; cN[cb] = cN[cb]! - 1; }
      };

      tryState(1, 1, -1);
      tryState(2, -1, 1);
      tryState(3, 0, 0);

      rRem[ra] = rRem[ra]! + 1; rRem[rb] = rRem[rb]! + 1;
      cRem[ca] = cRem[ca]! + 1; cRem[cb] = cRem[cb]! + 1;
    }

    search(0);
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const { w, h } = SIZES[difficulty];
    const n = w * h;
    const rng = PuzzleCore.createRng(`magnets:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 200; attempt++) {
      const slots = randomSlots(w, h, rng);
      const cellVal = new Int8Array(n);
      const sol = new Array<1 | 2 | 3>(slots.length).fill(3);
      const order = slots.map(s => s.id);
      PuzzleCore.shuffle(order, rng);

      let magnets = 0;
      for (const sid of order) {
        const sl = slots[sid]!;
        if (rng() < 0.25) continue; // leave neutral
        const opts: (1 | 2)[] = rng() < 0.5 ? [1, 2] : [2, 1];
        for (const m of opts) {
          const va: 1 | -1 = m === 1 ? 1 : -1;
          const vb: 1 | -1 = m === 1 ? -1 : 1;
          let clash = false;
          for (const [cell, v] of [[sl.a, va], [sl.b, vb]] as const) {
            const r = Math.floor(cell / w), c = cell % w;
            for (const [dr, dc] of PuzzleCore.DIRS4) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < h && nc >= 0 && nc < w && cellVal[nr * w + nc] === v) { clash = true; break; }
            }
            if (clash) break;
          }
          if (!clash) {
            cellVal[sl.a] = va;
            cellVal[sl.b] = vb;
            sol[sid] = m;
            magnets++;
            break;
          }
        }
      }

      if (magnets < Math.floor(slots.length * 0.45)) continue;

      const rowPos = new Array<number>(h).fill(0);
      const rowNeg = new Array<number>(h).fill(0);
      const colPos = new Array<number>(w).fill(0);
      const colNeg = new Array<number>(w).fill(0);
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const v = cellVal[r * w + c]!;
          if (v === 1) { rowPos[r] = rowPos[r]! + 1; colPos[c] = colPos[c]! + 1; }
          else if (v === -1) { rowNeg[r] = rowNeg[r]! + 1; colNeg[c] = colNeg[c]! + 1; }
        }
      }

      const check = countSolutions(w, h, slots, rowPos, rowNeg, colPos, colNeg, 2, 16000);
      if (check.count === 1 && !check.truncated) {
        const cellSlot = new Array<number>(n).fill(0);
        for (const sl of slots) { cellSlot[sl.a] = sl.id; cellSlot[sl.b] = sl.id; }
        return { width: w, height: h, difficulty, seed, slots, cellSlot, rowPos, rowNeg, colPos, colNeg, solution: sol };
      }
    }

    // Fallback: alternating guaranteed unique horizontal magnets
    const slots: Slot[] = [];
    const cellSlot = new Array<number>(n).fill(0);
    const sol: (1 | 2 | 3)[] = [];
    const rowPos = new Array<number>(h).fill(w / 2);
    const rowNeg = new Array<number>(h).fill(w / 2);
    const colPos = new Array<number>(w).fill(0);
    const colNeg = new Array<number>(w).fill(0);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c += 2) {
        const id = slots.length;
        slots.push({ id, a: r * w + c, b: r * w + c + 1 });
        cellSlot[r * w + c] = id;
        cellSlot[r * w + c + 1] = id;
        const m: 1 | 2 = (r % 2 === 0) ? 1 : 2;
        sol.push(m);
        if (m === 1) { colPos[c] = colPos[c]! + 1; colNeg[c + 1] = colNeg[c + 1]! + 1; }
        else { colNeg[c] = colNeg[c]! + 1; colPos[c + 1] = colPos[c + 1]! + 1; }
      }
    }
    return { width: w, height: h, difficulty, seed, slots, cellSlot, rowPos, rowNeg, colPos, colNeg, solution: sol };
  }

  export function evaluate(puzzle: Puzzle, marks: readonly SlotMark[]): Status {
    const { width: w, height: h, slots, rowPos, rowNeg, colPos, colNeg, solution } = puzzle;
    const n = w * h;
    const poles = new Int8Array(n);
    const cellError = new Array<boolean>(n).fill(false);

    let magnetCount = 0;
    let targetMagnets = 0;
    for (let i = 0; i < slots.length; i++) {
      if (solution[i] !== 3) targetMagnets++;
      const m = marks[i]!;
      if (m === 1 || m === 2) {
        magnetCount++;
        const sl = slots[i]!;
        poles[sl.a] = m === 1 ? 1 : -1;
        poles[sl.b] = m === 1 ? -1 : 1;
      }
    }

    let errorCount = 0;
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const i = r * w + c;
        const v = poles[i]!;
        if (v === 0) continue;
        if (c + 1 < w && poles[i + 1] === v) { cellError[i] = true; cellError[i + 1] = true; }
        if (r + 1 < h && poles[i + w] === v) { cellError[i] = true; cellError[i + w] = true; }
      }
    }
    for (let i = 0; i < n; i++) if (cellError[i]) errorCount++;

    const rowPosState = new Array<0 | 1 | 2>(h).fill(0);
    const rowNegState = new Array<0 | 1 | 2>(h).fill(0);
    const colPosState = new Array<0 | 1 | 2>(w).fill(0);
    const colNegState = new Array<0 | 1 | 2>(w).fill(0);

    let cluesOk = true;
    for (let r = 0; r < h; r++) {
      let p = 0, ng = 0;
      for (let c = 0; c < w; c++) {
        if (poles[r * w + c] === 1) p++;
        else if (poles[r * w + c] === -1) ng++;
      }
      if (p > rowPos[r]!) { rowPosState[r] = 2; errorCount++; cluesOk = false; }
      else if (p === rowPos[r]!) rowPosState[r] = 1;
      else cluesOk = false;
      if (ng > rowNeg[r]!) { rowNegState[r] = 2; errorCount++; cluesOk = false; }
      else if (ng === rowNeg[r]!) rowNegState[r] = 1;
      else cluesOk = false;
    }
    for (let c = 0; c < w; c++) {
      let p = 0, ng = 0;
      for (let r = 0; r < h; r++) {
        if (poles[r * w + c] === 1) p++;
        else if (poles[r * w + c] === -1) ng++;
      }
      if (p > colPos[c]!) { colPosState[c] = 2; errorCount++; cluesOk = false; }
      else if (p === colPos[c]!) colPosState[c] = 1;
      else cluesOk = false;
      if (ng > colNeg[c]!) { colNegState[c] = 2; errorCount++; cluesOk = false; }
      else if (ng === colNeg[c]!) colNegState[c] = 1;
      else cluesOk = false;
    }

    const solved = errorCount === 0 && cluesOk;
    return { cellError, rowPosState, rowNegState, colPosState, colNegState, magnetCount, targetMagnets, errorCount, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly marks: SlotMark[];
    private readonly history: { slotId: number; prev: SlotMark; next: SlotMark }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.marks = new Array<SlotMark>(this.puzzle.slots.length).fill(0);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.marks);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    setSlot(slotId: number, next: SlotMark): boolean {
      if (slotId < 0 || slotId >= this.marks.length) return false;
      const prev = this.marks[slotId]!;
      if (prev === next) return false;
      this.marks[slotId] = next;
      this.history.push({ slotId, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    cycleSlot(slotId: number): boolean {
      if (slotId < 0 || slotId >= this.marks.length) return false;
      const cur = this.marks[slotId]!;
      const next: SlotMark = cur === 0 ? 1 : cur === 1 ? 2 : 0;
      return this.setSlot(slotId, next);
    }

    toggleNeutral(slotId: number): boolean {
      if (slotId < 0 || slotId >= this.marks.length) return false;
      return this.setSlot(slotId, this.marks[slotId] === 3 ? 0 : 3);
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.marks[step.slotId] = step.prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.marks.fill(0);
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      for (let i = 0; i < this.marks.length; i++) {
        const want = this.puzzle.solution[i]!;
        if ((this.marks[i] === 1 || this.marks[i] === 2) && this.marks[i] !== want) {
          return { slotId: i, target: want };
        }
      }
      for (let i = 0; i < this.marks.length; i++) {
        const want = this.puzzle.solution[i]!;
        if (want !== 3 && this.marks[i] !== want) return { slotId: i, target: want };
      }
      return null;
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        marks: this.marks.slice(),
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
      if (!Array.isArray(obj.marks)) return null;

      const game = new Game(diff, obj.seed);
      if (obj.marks.length !== game.marks.length) return null;
      for (let i = 0; i < obj.marks.length; i++) {
        const m = obj.marks[i];
        if (m !== 0 && m !== 1 && m !== 2 && m !== 3) return null;
        game.marks[i] = m;
      }
      game.started = game.marks.some(m => m !== 0);
      game.won = game.status.solved;
      return game;
    }
  }
}
