namespace Mines {
  export const sizes = [10, 25, 50, 200, 500] as const;
  export const minSide = 5;
  export const maxSide = 1000;
  export const maxNoGuessSide = 32;
  export const levels = ['easy', 'medium', 'hard'] as const;
  export type Size = number;
  export type Difficulty = typeof levels[number];
  export type Mode = 'normal' | 'expert';
  export const density = { easy: .12, medium: .16, hard: .20 };
  export const isValidSide = (n: unknown): n is number =>
    typeof n === 'number' && Number.isInteger(n) && n >= minSide && n <= maxSide;
  export const mineCount = (side: Size, level: Difficulty) =>
    Math.max(1, Math.min(side * side - 9, Math.round(side * side * density[level])));
  const seedAlphabet = '23456789abcdefghjkmnpqrstuvwxyz';
  export function randomSeed(): string {
    let out = '';
    for (let i = 0; i < 8; i++) out += seedAlphabet[Math.floor(Math.random() * seedAlphabet.length)]!;
    return out;
  }
  function hashSeed(seed: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  export function seededRng(seed: string): () => number {
    let state = hashSeed(seed) || 1;
    return () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  export function seedStartCell(seed: string, side: number): number {
    const rng = seededRng(seed + '#start');
    const margin = side >= 10 ? 2 : 0;
    const span = Math.max(1, side - margin * 2);
    const x = margin + Math.floor(rng() * span);
    const y = margin + Math.floor(rng() * span);
    return y * side + x;
  }
  type Clue = { area: number[]; count: number };

  function createBoard(side: Size, level: Difficulty) {
    const total = mineCount(side, level);
    const cells = Array.from({ length: side * side }, (_, i) => i);
    const around = cells.map(i => {
      const neighbors: number[] = [];
      const x = i % side, y = Math.floor(i / side);
      for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
        for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
          if (r * side + c !== i) neighbors.push(r * side + c);
        }
      }
      return neighbors;
    });
    function count(layout: Set<number>, i: number) {
      let n = 0;
      for (const j of around[i]!) if (layout.has(j)) n++;
      return n;
    }

    // Flags are guesses. Only revealed numbers and the mine total are evidence.
    function constraints(layout: Set<number>, open: Set<number>) {
      const clues: Clue[] = [];
      for (const i of open) {
        const area = around[i]!.filter(j => !open.has(j));
        if (area.length) clues.push({ area, count: count(layout, i) });
      }
      clues.push({ area: cells.filter(i => !open.has(i)), count: total });
      return clues;
    }

    // -1 unknown, 0 safe, 1 mine. Return a frontier cell to branch on, or
    // -1 if only the global total remains. null means a contradiction.
    function propagate(clues: Clue[], state: Int8Array, layout: Set<number>): number | null {
      for (;;) {
        let changed = false, branch = -1, smallest = Infinity;
        for (const clue of clues) {
          let left = clue.count, unknown = 0, last = -1, original = 0;
          for (const i of clue.area) {
            if (state[i] === -1) { unknown++; last = i; if (layout.has(i)) original++; }
            else left -= state[i]!;
          }
          if (left < 0 || left > unknown) return null;
          if (!unknown) continue;
          if (left === 0 || left === unknown) {
            for (const i of clue.area) if (state[i] === -1) state[i] = left ? 1 : 0;
            changed = true;
          } else if (clue !== clues.at(-1)) {
            // Resolve conflicts near the target before branching on distant regions.
            const priority = unknown + (original === left ? 8 : 0);
            if (priority < smallest) { smallest = priority; branch = last; }
          }
        }
        if (!changed) return branch;
      }
    }

    // Try to refute safety. A witness doubles as the final layout on a guess.
    // Prefer the original placement, but explore both values before proving safe.
    function withMine(layout: Set<number>, open: Set<number>, target: number) {
      if (open.has(target)) return null;
      if (layout.has(target)) return layout;
      // A swap outside all visible clues needs no search.
      if (around[target]!.every(i => !open.has(i))) {
        for (const i of layout) if (around[i]!.every(j => !open.has(j))) {
          const result = new Set(layout);
          result.delete(i);
          result.add(target);
          return result;
        }
      }
      const clues = constraints(layout, open);
      function search(state: Int8Array): Set<number> | null {
        const i = propagate(clues, state, layout);
        if (i === null) return null;
        if (i === -1) {
          const result = new Set(cells.filter(j => state[j] === 1));
          // Unconstrained cells are interchangeable. Fill them without branching.
          for (const pool of [layout, cells]) {
            for (const j of pool) if (state[j] === -1 && result.size < total) result.add(j);
          }
          return result;
        }
        const first = Number(layout.has(i));
        const copy = state.slice();
        copy[i] = first;
        const result = search(copy);
        if (result) return result;
        state[i] = 1 - first;
        return search(state);
      }
      const state = new Int8Array(cells.length).fill(-1);
      for (const j of open) state[j] = 0;
      state[target] = 1;
      return search(state);
    }

    function expand(layout: Set<number>, open: Set<number>, queue: number[], flags?: Set<number>, opened?: number[]) {
      for (const i of queue) {
        if (open.has(i) || flags?.has(i)) continue;
        open.add(i);
        opened?.push(i);
        if (count(layout, i) === 0) queue.push(...around[i]!);
      }
    }

    // Each opening is one click. A number outside every opening needs its own click.
    function benchmark(layout: Set<number>) {
      const reached = new Set<number>();
      let openings = 0;
      for (const i of cells) {
        if (layout.has(i) || reached.has(i) || count(layout, i)) continue;
        expand(layout, reached, [i]);
        openings++;
      }
      return openings + cells.length - layout.size - reached.size;
    }

    // Replay only deductions. Revisit a clue when a neighbor becomes known,
    // instead of scanning the whole board again for every wave of new clues.
    function solve(layout: Set<number>, first: number) {
      const state = new Int8Array(cells.length).fill(-1);
      const queue: number[] = [];
      let remaining = total, unknown = cells.length;
      function mark(i: number, mine: number) {
        state[i] = mine;
        unknown--;
        remaining -= mine;
        if (!mine) queue.push(i);
        for (const j of around[i]!) if (state[j] === 0) queue.push(j);
      }
      mark(first, 0);
      for (const i of queue) {
        let left = 0, hidden = 0;
        for (const j of around[i]!) {
          if (layout.has(j)) left++;
          if (state[j] === 1) left--;
          if (state[j] === -1) hidden++;
        }
        if (hidden && (left === 0 || left === hidden)) {
          for (const j of around[i]!) if (state[j] === -1) mark(j, left ? 1 : 0);
        }
      }
      // The global mine count resolves all remaining tiles in either case.
      return remaining === 0 || remaining === unknown ? null : state;
    }

    function solvable(layout: Set<number>, first: number) {
      return benchmark(layout) > 1 && !solve(layout, first);
    }

    function generate(first: number, random = Math.random) {
      // After a stalled random board, use a repeatable sequence so every
      // supported starting position can be checked even with a broken RNG.
      let seed = first + 1;
      const fallback = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2**32;
      for (let attempt = 0; attempt < 4; attempt++) {
        if (attempt) random = fallback;
        const pool = cells.filter(i => i !== first && !around[first]!.includes(i));
        const pick = (list: number[]) => list[Math.floor(random() * list.length)]!;
        for (let i = 0; i < total; i++) {
          const j = i + Math.floor(random() * (pool.length - i));
          [pool[i], pool[j]] = [pool[j]!, pool[i]!];
        }
        const layout = new Set(pool.slice(0, total));
        for (let step = 0; step < 64; step++) {
          const stuck = solve(layout, first);
          if (!stuck) {
            if (benchmark(layout) > 1) return layout;
            break;
          }
          // Move a mine on the stalled frontier, then re-prove from scratch.
          const blocked = [...layout].filter(i => stuck[i] === -1 && around[i]!.some(j => stuck[j] === 0));
          const from = pick(blocked.length ? blocked : [...layout].filter(i => stuck[i] === -1));
          const to = pick(pool.filter(i => !layout.has(i)));
          layout.delete(from);
          layout.add(to);
        }
      }
      throw new Error('No solvable layout');
    }
    return { side, level, cells, total, count, around, expand, withMine, generate, solvable, benchmark };
  }

  export class Game {
    readonly board;
    readonly seed: string;
    private readonly useSeedRng: boolean;
    constructor(readonly mode: Mode, side: Size = 10, level: Difficulty = 'medium', seed?: string) {
      this.board = createBoard(side, level);
      this.useSeedRng = seed !== undefined && seed.trim().length > 0;
      this.seed = this.useSeedRng ? seed!.trim() : randomSeed();
    }
    restart() {
      const first = this.open.values().next().value;
      this.open.clear();
      this.lastOpened.length = 0;
      this.flags.clear();
      this.hit = -1;
      this.guessed = false;
      this.lossLayout = undefined;
      // Replaying the original opening is not a guess against an empty board.
      if (first !== undefined) this.board.expand(this.layout, this.open, [first], this.flags, this.lastOpened);
    }
    fresh() { return new Game(this.mode, this.board.side, this.board.level); }
    benchmark = 0;
    readonly open = new Set<number>();
    readonly lastOpened: number[] = [];
    readonly flags = new Set<number>();
    layout = new Set<number>();
    // A counterexample explains a lost guess, but is not the generated board.
    private lossLayout: Set<number> | undefined;
    hit = -1;
    guessed = false;
    toJSON() {
      return { mode: this.mode, side: this.board.side, level: this.board.level, seed: this.seed, open: [...this.open], flags: [...this.flags], layout: [...this.layout] };
    }

    static restore(data: unknown) {
      if (!isObject(data) || (data.mode !== 'normal' && data.mode !== 'expert')) return;
      const rawSide = data.side === undefined ? 10 : data.side;
      const side = isValidSide(rawSide) && rawSide <= maxNoGuessSide ? rawSide : undefined;
      const level = levels.find(l => l === (data.level === undefined ? 'medium' : data.level));
      if (!side || !level) return;
      const savedSeed = typeof data.seed === 'string' && data.seed.trim() ? data.seed.trim() : undefined;
      const game = new Game(data.mode, side, level, savedSeed);
      const { cells, total, solvable } = game.board;
      const valid = (a: unknown): a is number[] => Array.isArray(a) && a.length <= cells.length &&
        a.every(i => Number.isInteger(i) && i >= 0 && i < cells.length) && new Set(a).size === a.length;
      if (!valid(data.open) || !valid(data.flags) || !valid(data.layout)) return;
      game.layout = new Set(data.layout);
      if (data.flags.length > total || data.open.some(i => game.layout.has(i))) return;
      for (const i of data.open) game.open.add(i);
      for (const i of data.flags) {
        if (game.open.has(i)) return;
        game.flags.add(i);
      }
      const first = data.open[0];
      if (first === undefined) return game.layout.size ? undefined : game;
      if (game.layout.size !== total || game.won || game.clue(first) || !solvable(game.layout, first)) return;
      game.benchmark = game.board.benchmark(game.layout);
      return game;
    }
    get won() { return this.open.size === this.board.cells.length - this.board.total; }
    get over() { return this.hit >= 0 || this.won; }
    clue(i: number) { return this.board.count(this.lossLayout ?? this.layout, i); }

    flag(i: number) {
      if (this.over || this.open.has(i)) return;
      if (!this.flags.delete(i) && this.flags.size < this.board.total) this.flags.add(i);
    }

    reveal(i: number) {
      this.lastOpened.length = 0;
      if (this.over || this.flags.has(i)) return;
      const { count, around, generate, expand, withMine } = this.board;
      let targets = [i];
      if (this.open.has(i)) {
        if (count(this.flags, i) !== this.clue(i)) return;
        targets = around[i]!.filter(j => !this.open.has(j) && !this.flags.has(j));
      }
      if (!this.layout.size) {
        this.layout = generate(i, this.useSeedRng ? seededRng(this.seed + '#' + this.board.side + '#' + this.board.level) : Math.random);
        this.benchmark = this.board.benchmark(this.layout);
      } else {
        // A chord is one move. Test every target against the pre-move clues.
        for (const j of targets) {
          const losing = this.mode === 'expert' ? withMine(this.layout, this.open, j)
            : this.layout.has(j) ? this.layout : null;
          if (losing) {
            this.guessed = !this.layout.has(j);
            this.lossLayout = losing;
            this.hit = j;
            return;
          }
        }
      }
      expand(this.layout, this.open, targets, this.flags, this.lastOpened);
      if (this.won) for (const j of this.layout) this.flags.add(j);
    }
    get cellCount() { return this.board.cells.length; }
    get openCount() { return this.open.size; }
    get flagCount() { return this.flags.size; }
    isOpen(i: number) { return this.open.has(i); }
    isFlag(i: number) { return this.flags.has(i); }
    isMine(i: number) { return (this.lossLayout ?? this.layout).has(i); }
  }

  export interface LargeSnapshot {
    mode: Mode;
    side: number;
    level: Difficulty;
    seed?: string;
    generated: boolean;
    mines: Uint8Array;
    opened: Uint8Array;
    flagged: Uint8Array;
  }

  // Keep live boards in the snapshot format so saving only copies the bytes.
  function hasBit(bits: Uint8Array, i: number) {
    return (bits[i >> 3]! & (1 << (i & 7))) !== 0;
  }

  function setBit(bits: Uint8Array, i: number, on = true) {
    const mask = 1 << (i & 7);
    if (on) bits[i >> 3]! |= mask;
    else bits[i >> 3]! &= ~mask;
  }

  function loadBits(src: Uint8Array, len: number, dst: Uint8Array) {
    dst.set(src);
    // Ignore unused bits in the final byte of a custom-sized board.
    if (len & 7) dst[dst.length - 1]! &= (1 << (len & 7)) - 1;
    let count = 0;
    for (let byte of dst) {
      while (byte) {
        byte &= byte - 1;
        count++;
      }
    }
    return count;
  }

  export class LargeGame {
    readonly board: { side: number; level: Difficulty; total: number };
    readonly cellCount: number;
    readonly seed: string;
    private readonly mines: Uint8Array;
    private readonly clues: Uint8Array;
    private readonly opened: Uint8Array;
    private readonly flagged: Uint8Array;
    private generated = false;
    private first = -1;
    benchmark = 0;
    openCount = 0;
    flagCount = 0;
    hit = -1;
    guessed = false;
    readonly lastOpened: number[] = [];

    constructor(readonly mode: Mode, side: number, level: Difficulty = 'medium', seed?: string) {
      const total = mineCount(side, level);
      this.board = { side, level, total };
      this.cellCount = side * side;
      this.seed = seed !== undefined && seed.trim().length > 0 ? seed.trim() : randomSeed();
      const bytes = (this.cellCount + 7) >> 3;
      this.mines = new Uint8Array(bytes);
      this.clues = new Uint8Array(this.cellCount);
      this.opened = new Uint8Array(bytes);
      this.flagged = new Uint8Array(bytes);
    }
    restart() {
      this.opened.fill(0);
      this.flagged.fill(0);
      this.openCount = this.flagCount = 0;
      this.hit = -1;
      this.guessed = false;
      this.lastOpened.length = 0;
      if (this.first >= 0) this.reveal(this.first);
    }
    fresh() { return new LargeGame(this.mode, this.board.side, this.board.level); }
    get won() { return this.openCount === this.cellCount - this.board.total; }
    get over() { return this.hit >= 0 || this.won; }
    isOpen(i: number) { return hasBit(this.opened, i); }
    isFlag(i: number) { return hasBit(this.flagged, i); }
    isMine(i: number) { return hasBit(this.mines, i); }
    clue(i: number) { return this.clues[i] ?? 0; }

    private generate(first: number) {
      this.first = first;
      const { side, total } = this.board;
      const fx = first % side, fy = Math.floor(first / side);
      const n = this.cellCount;
      const rng = seededRng(this.seed + '#' + side + '#' + this.board.level);
      let placed = 0;
      // Fast rejection sampling avoids allocating a 1M-element pool array.
      while (placed < total) {
        const idx = Math.floor(rng() * n);
        if (this.isMine(idx)) continue;
        const x = idx % side, y = Math.floor(idx / side);
        if (Math.abs(x - fx) <= 1 && Math.abs(y - fy) <= 1) continue;
        setBit(this.mines, idx);
        placed++;
        const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
        const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
        for (let r = r0; r <= r1; r++) {
          const row = r * side;
          for (let c = c0; c <= c1; c++) {
            const j = row + c;
            if (j !== idx) this.clues[j] = this.clues[j]! + 1;
          }
        }
      }
      this.generated = true;
    }

    flag(i: number) {
      if (this.over || i < 0 || i >= this.cellCount || this.isOpen(i)) return;
      if (this.isFlag(i)) {
        setBit(this.flagged, i, false);
        this.flagCount--;
      } else if (this.flagCount < this.board.total) {
        setBit(this.flagged, i);
        this.flagCount++;
      }
    }

    reveal(i: number) {
      this.lastOpened.length = 0;
      if (this.over || i < 0 || i >= this.cellCount || this.isFlag(i)) return;
      const { side } = this.board;
      const targets: number[] = [];
      if (this.isOpen(i)) {
        const x = i % side, y = Math.floor(i / side);
        const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
        const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
        let flagsAround = 0;
        for (let r = r0; r <= r1; r++) {
          const row = r * side;
          for (let c = c0; c <= c1; c++) {
            const j = row + c;
            if (j !== i && this.isFlag(j)) flagsAround++;
          }
        }
        if (flagsAround !== this.clues[i]) return;
        for (let r = r0; r <= r1; r++) {
          const row = r * side;
          for (let c = c0; c <= c1; c++) {
            const j = row + c;
            if (j !== i && !this.isOpen(j) && !this.isFlag(j)) targets.push(j);
          }
        }
      } else {
        targets.push(i);
      }
      if (!this.generated) this.generate(i);
      for (const j of targets) {
        if (this.isMine(j)) {
          this.hit = j;
          return;
        }
      }
      const queue: number[] = [];
      for (const j of targets) {
        if (!this.isOpen(j) && !this.isFlag(j)) {
          setBit(this.opened, j);
          this.openCount++;
          if (this.lastOpened.length < 600) this.lastOpened.push(j);
          if (this.clues[j] === 0) queue.push(j);
        }
      }
      for (let head = 0; head < queue.length; head++) {
        const cur = queue[head]!;
        const x = cur % side, y = Math.floor(cur / side);
        const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
        const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
        for (let r = r0; r <= r1; r++) {
          const row = r * side;
          for (let c = c0; c <= c1; c++) {
            const j = row + c;
            if (!this.isOpen(j) && !this.isFlag(j) && !this.isMine(j)) {
              setBit(this.opened, j);
              this.openCount++;
              if (this.lastOpened.length < 600) this.lastOpened.push(j);
              if (this.clues[j] === 0) queue.push(j);
            }
          }
        }
      }
      if (this.won) {
        this.flagged.set(this.mines);
        this.flagCount = this.board.total;
      }
    }

    snapshot(): LargeSnapshot {
      return {
        mode: this.mode,
        side: this.board.side,
        level: this.board.level,
        seed: this.seed,
        generated: this.generated,
        mines: this.mines.slice(),
        opened: this.opened.slice(),
        flagged: this.flagged.slice()
      };
    }

    static restoreSnapshot(data: unknown): LargeGame | undefined {
      if (!isObject(data) || (data.mode !== 'normal' && data.mode !== 'expert')) return;
      if (!isValidSide(data.side) || data.side <= maxNoGuessSide) return;
      const level = levels.find(l => l === data.level);
      if (!level || typeof data.generated !== 'boolean') return;
      if (!(data.mines instanceof Uint8Array) || !(data.opened instanceof Uint8Array) || !(data.flagged instanceof Uint8Array)) return;
      const expectedBytes = (data.side * data.side + 7) >> 3;
      if (data.mines.length !== expectedBytes || data.opened.length !== expectedBytes || data.flagged.length !== expectedBytes) return;
      const savedSeed = typeof data.seed === 'string' && data.seed.trim() ? data.seed.trim() : undefined;
      const game = new LargeGame(data.mode, data.side, level, savedSeed);
      const mineCountLoaded = loadBits(data.mines, game.cellCount, game.mines);
      const openCount = loadBits(data.opened, game.cellCount, game.opened);
      const flagCount = loadBits(data.flagged, game.cellCount, game.flagged);
      if (data.generated && mineCountLoaded !== game.board.total) return;
      if (!data.generated && (mineCountLoaded !== 0 || openCount !== 0)) return;
      if (flagCount > game.board.total) return;
      for (let i = 0; i < expectedBytes; i++) {
        if (game.opened[i]! & (game.mines[i]! | game.flagged[i]!)) return;
      }
      if (openCount >= game.cellCount - game.board.total) return;
      game.generated = data.generated;
      game.openCount = openCount;
      game.flagCount = flagCount;
      if (data.generated) {
        const { side } = game.board;
        for (let idx = 0; idx < game.cellCount; idx++) {
          if (!game.isMine(idx)) continue;
          const x = idx % side, y = Math.floor(idx / side);
          const r0 = Math.max(0, y - 1), r1 = Math.min(side - 1, y + 1);
          const c0 = Math.max(0, x - 1), c1 = Math.min(side - 1, x + 1);
          for (let r = r0; r <= r1; r++) {
            const row = r * side;
            for (let c = c0; c <= c1; c++) {
              const j = row + c;
              if (j !== idx) game.clues[j] = game.clues[j]! + 1;
            }
          }
        }
        // Snapshots store the open cells, but not their order. Replay a known zero on restart.
        game.first = game.clues.findIndex((n, i) => !n && game.isOpen(i));
      }
      return game;
    }
  }

  export type AnyGame = Game | LargeGame;

  type VisibleBoard = Pick<AnyGame, 'board' | 'cellCount' | 'openCount' | 'flagCount' | 'over' | 'isOpen' | 'isFlag' | 'clue'>;
  interface VisibleClue {
    index: number;
    count: number;
    hidden: number[];
  }
  export interface Hint {
    target: number;
    mine: boolean;
    reason:
      | { kind: 'local'; clue: VisibleClue; confirmed: VisibleClue[] }
      | { kind: 'subset'; inner: VisibleClue; outer: VisibleClue }
      | { kind: 'total'; proven: number };
  }

  /** Flags affect which action is useful, never which cells are logically proven mines. */
  export function findHint(game: VisibleBoard): Hint | null {
    if (!game.openCount || game.over) return null;
    const { side, total } = game.board;
    const scanHidden = (i: number, out: number[]) => {
      let size = 0;
      const y = Math.floor(i / side), x = i % side;
      for (let r = Math.max(0, y - 1); r <= Math.min(side - 1, y + 1); r++) {
        for (let c = Math.max(0, x - 1); c <= Math.min(side - 1, x + 1); c++) {
          const j = r * side + c;
          if (!game.isOpen(j)) out[size++] = j;
        }
      }
      return size;
    };
    const read = (i: number): VisibleClue => {
      const hidden: number[] = [];
      scanHidden(i, hidden);
      return { index: i, count: game.clue(i), hidden };
    };
    // Store the proving clue's index plus one. Zero means no proof yet.
    const witness = new Int32Array(game.cellCount);
    const candidates: number[] = [];
    // Reuse the same neighbor buffer for every clue in the first pass.
    const hidden: number[] = [];
    let proven = 0;
    const canFlag = game.flagCount < total;
    for (let i = 0; i < game.cellCount; i++) {
      if (!game.isOpen(i)) continue;
      const size = scanHidden(i, hidden);
      if (!size) continue;
      const count = game.clue(i);
      if (!count) return {
        target: hidden[0]!, mine: false, reason: { kind: 'local', clue: read(i), confirmed: [] },
      };
      if (count !== size) {
        if (count < size) candidates.push(i);
        continue;
      }
      for (let k = 0; k < size; k++) {
        const j = hidden[k]!;
        if (canFlag && !game.isFlag(j)) return {
          target: j, mine: true, reason: { kind: 'local', clue: read(i), confirmed: [] },
        };
        if (!witness[j]) {
          witness[j] = i + 1;
          proven++;
        }
      }
    }

    // Only clues with more hidden cells than mines can yield a safe move.
    const frontier = new Map<number, VisibleClue>();
    for (const i of candidates) {
      const clue = read(i);
      const confirmed = clue.hidden.filter(j => witness[j] !== 0);
      if (confirmed.length === clue.count) {
        const sources = new Set(confirmed.map(j => witness[j]! - 1));
        return {
          target: clue.hidden.find(j => !witness[j])!, mine: false,
          reason: { kind: 'local', clue, confirmed: Array.from(sources, read) },
        };
      }
      // Bound optional pair comparisons on very large random boards.
      if (frontier.size < 4096) frontier.set(i, clue);
    }
    if (proven === total) {
      for (let i = 0; i < game.cellCount; i++) {
        if (!game.isOpen(i) && !witness[i])
          return { target: i, mine: false, reason: { kind: 'total', proven } };
      }
    }

    // Compare nearby clues. If one hidden set contains the other, subtract their counts.
    for (const inner of frontier.values()) {
      const x = inner.index % side, y = Math.floor(inner.index / side);
      for (let r = Math.max(0, y - 2); r <= Math.min(side - 1, y + 2); r++) {
        for (let c = Math.max(0, x - 2); c <= Math.min(side - 1, x + 2); c++) {
          const outer = frontier.get(r * side + c);
          if (!outer || outer.hidden.length <= inner.hidden.length) continue;
          if (!inner.hidden.every(j => outer.hidden.includes(j))) continue;
          const extra = outer.hidden.filter(j => !inner.hidden.includes(j));
          const diff = outer.count - inner.count;
          if (diff !== 0 && diff !== extra.length) continue;
          const target = extra.find(j => !diff || (canFlag && !game.isFlag(j)));
          if (target !== undefined) return { target, mine: diff > 0, reason: { kind: 'subset', inner, outer } };
        }
      }
    }
    return null;
  }

  export function create(mode: Mode, side: number = 10, level: Difficulty = 'medium', seed?: string): AnyGame {
    return side > maxNoGuessSide ? new LargeGame(mode, side, level, seed) : new Game(mode, side, level, seed);
  }
  export function openSeeded(game: AnyGame): number {
    const start = seedStartCell(game.seed, game.board.side);
    game.reveal(start);
    return start;
  }
}
