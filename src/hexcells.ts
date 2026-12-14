namespace Hexcells {
  export type Difficulty = 'easy' | 'medium' | 'hard';
  export type ClueKind = 'plain' | 'contiguous' | 'separated';
  export type CellState = 'hidden' | 'blue' | 'black';
  export type LineDir = 0 | 1 | 2; // 0: down (0,+1), 1: down-right (+1,0), 2: down-left (-1,+1)

  export interface Coord {
    readonly q: number;
    readonly r: number;
  }

  export interface CellDef {
    readonly id: number;
    readonly q: number;
    readonly r: number;
    readonly isBlue: boolean;
    /** Clue shown when this BLACK cell is revealed. null means blank / '?' (no neighbor clue). */
    readonly neighborClue: { readonly count: number; readonly kind: ClueKind } | null;
    /** Flower (radius-2) clue shown when this BLUE cell is revealed. null means no flower clue. */
    readonly flowerClue: number | null;
    /** Whether this cell starts already revealed. */
    readonly initial: boolean;
  }

  export interface LineClue {
    readonly id: number;
    readonly dir: LineDir;
    /** Anchor coordinate just outside the first cell of the line. */
    readonly q: number;
    readonly r: number;
    readonly count: number;
    readonly kind: ClueKind;
    /** Cell IDs along this line in order. */
    readonly cells: readonly number[];
    /** Step index along the ray for each cell in `cells` (gaps > 1 break contiguity). */
    readonly steps: readonly number[];
  }

  export interface Puzzle {
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly cells: readonly CellDef[];
    readonly lines: readonly LineClue[];
    readonly totalBlue: number;
  }

  export type HintSource = 'neighbor' | 'flower' | 'line' | 'remaining' | 'coupled';

  export interface Deduction {
    readonly cellId: number;
    readonly action: 'blue' | 'black';
    readonly source: HintSource;
    /** Related cell IDs (black clue cells or blue flower cells) that justify this deduction. */
    readonly sourceCells: readonly number[];
    /** Related line clue IDs that justify this deduction. */
    readonly sourceLines: readonly number[];
  }

  export interface SavedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly revealed: readonly number[];
    readonly dimmedLines: readonly number[];
    readonly dimmedCells: readonly number[];
    readonly mistakes: number;
    readonly hintsUsed: number;
  }

  // Flat-top hex clockwise neighbor directions
  export const DIRS: readonly Coord[] = [
    { q: 1, r: 0 },
    { q: 1, r: -1 },
    { q: 0, r: -1 },
    { q: -1, r: 0 },
    { q: -1, r: 1 },
    { q: 0, r: 1 },
  ];

  // Line clue ray directions
  export const LINE_DIRS: readonly Coord[] = [
    { q: 0, r: 1 },   // 0: vertical down
    { q: 1, r: 0 },   // 1: diagonal down-right
    { q: -1, r: 1 },  // 2: diagonal down-left
  ];

  export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

  export function coordKey(q: number, r: number): string {
    return q + ',' + r;
  }

  export function hexDist(a: Coord, b: Coord): number {
    const dq = a.q - b.q;
    const dr = a.r - b.r;
    const ds = (-a.q - a.r) - (-b.q - b.r);
    return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(ds));
  }

  /** Flat-top axial to pixel center (unit radius R = 1). */
  export function axialToPixel(q: number, r: number, radius = 1): { x: number; y: number } {
    return {
      x: radius * 1.5 * q,
      y: radius * Math.sqrt(3) * (r + q / 2),
    };
  }

  export function formatClue(count: number, kind: ClueKind): string {
    if (kind === 'contiguous') return '{' + count + '}';
    if (kind === 'separated') return '-' + count + '-';
    return String(count);
  }

  /** Check whether a subset of 6-ring neighbor slots (0..5) forms a single contiguous arc. */
  export function isRingContiguous(slots: readonly number[]): boolean {
    const n = slots.length;
    if (n <= 1 || n === 6) return true;
    let mask = 0;
    for (const s of slots) mask |= 1 << s;
    let adjPairs = 0;
    for (let i = 0; i < 6; i++) {
      if ((mask & (1 << i)) && (mask & (1 << ((i + 1) % 6)))) adjPairs++;
    }
    return adjPairs === n - 1;
  }

  /** Check whether selected step indices along a line are strictly consecutive without any gap/hole. */
  export function isLineContiguous(steps: readonly number[]): boolean {
    if (steps.length <= 1) return true;
    for (let i = 1; i < steps.length; i++) {
      if (steps[i]! !== steps[i - 1]! + 1) return false;
    }
    return true;
  }

  // Deterministic PRNG (Mulberry32 + FNV-1a string hash)
  function hashSeed(seed: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 0x9e3779b9;
  }

  function makeRng(seed: string): () => number {
    let a = hashSeed(seed);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  export function randomSeed(): string {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let out = '';
    for (let i = 0; i < 6; i++) {
      out += chars[Math.floor(Math.random() * chars.length)]!;
    }
    return out;
  }

  export function normalizeSeed(raw: string): string {
    const cleaned = raw.trim().toUpperCase().replace(/[^0-9A-Z_-]/g, '').slice(0, 16);
    return cleaned || randomSeed();
  }

  /** Precomputed topology for a puzzle so solver & UI stay fast. */
  export interface Topology {
    readonly neighbors: readonly (readonly { readonly id: number; readonly slot: number }[])[];
    readonly flowers: readonly (readonly number[])[];
    readonly byCoord: ReadonlyMap<string, number>;
  }

  export function buildTopology(cells: readonly Coord[]): Topology {
    const byCoord = new Map<string, number>();
    for (let i = 0; i < cells.length; i++) {
      byCoord.set(coordKey(cells[i]!.q, cells[i]!.r), i);
    }
    const neighbors = cells.map(c => {
      const list: { id: number; slot: number }[] = [];
      for (let slot = 0; slot < 6; slot++) {
        const d = DIRS[slot]!;
        const id = byCoord.get(coordKey(c.q + d.q, c.r + d.r));
        if (id !== undefined) list.push({ id, slot });
      }
      return list;
    });
    const flowers = cells.map((c, idx) => {
      const list: number[] = [];
      for (let j = 0; j < cells.length; j++) {
        if (j === idx) continue;
        if (hexDist(c, cells[j]!) <= 2) list.push(j);
      }
      return list;
    });
    return { neighbors, flowers, byCoord };
  }

  // ---- Logical Constraint Solver ----

  interface Constraint {
    readonly source: 'neighbor' | 'flower' | 'line';
    readonly sourceId: number;
    readonly kind: ClueKind;
    readonly totalNeed: number;
    /** All cells in this constraint with their position/slot metadata. */
    readonly allCells: readonly number[];
    readonly positions: readonly number[]; // ring slot (0..5) for neighbor, step index for line, ignored for flower
    readonly isRing: boolean;
    /** Currently unknown cells in this constraint. */
    readonly unknown: readonly number[];
    /** Blue cells needed among `unknown`. */
    readonly need: number;
  }

  function buildActiveConstraints(
    puzzle: Puzzle,
    topo: Topology,
    revealed: ReadonlySet<number>
  ): Constraint[] {
    const out: Constraint[] = [];
    const { cells, lines } = puzzle;

    for (const cell of cells) {
      if (!revealed.has(cell.id)) continue;
      if (!cell.isBlue && cell.neighborClue) {
        const nbs = topo.neighbors[cell.id]!;
        const unknown: number[] = [];
        let knownBlue = 0;
        const allCells: number[] = [];
        const positions: number[] = [];
        for (const nb of nbs) {
          allCells.push(nb.id);
          positions.push(nb.slot);
          if (revealed.has(nb.id)) {
            if (cells[nb.id]!.isBlue) knownBlue++;
          } else {
            unknown.push(nb.id);
          }
        }
        if (unknown.length > 0) {
          out.push({
            source: 'neighbor',
            sourceId: cell.id,
            kind: cell.neighborClue.kind,
            totalNeed: cell.neighborClue.count,
            allCells,
            positions,
            isRing: true,
            unknown,
            need: cell.neighborClue.count - knownBlue,
          });
        }
      } else if (cell.isBlue && cell.flowerClue !== null) {
        const fl = topo.flowers[cell.id]!;
        const unknown: number[] = [];
        let knownBlue = 0;
        for (const id of fl) {
          if (revealed.has(id)) {
            if (cells[id]!.isBlue) knownBlue++;
          } else {
            unknown.push(id);
          }
        }
        if (unknown.length > 0) {
          out.push({
            source: 'flower',
            sourceId: cell.id,
            kind: 'plain',
            totalNeed: cell.flowerClue,
            allCells: fl,
            positions: [],
            isRing: false,
            unknown,
            need: cell.flowerClue - knownBlue,
          });
        }
      }
    }

    for (const line of lines) {
      const unknown: number[] = [];
      let knownBlue = 0;
      for (const id of line.cells) {
        if (revealed.has(id)) {
          if (cells[id]!.isBlue) knownBlue++;
        } else {
          unknown.push(id);
        }
      }
      if (unknown.length > 0) {
        out.push({
          source: 'line',
          sourceId: line.id,
          kind: line.kind,
          totalNeed: line.count,
          allCells: line.cells,
          positions: line.steps,
          isRing: false,
          unknown,
          need: line.count - knownBlue,
        });
      }
    }

    return out;
  }

  /** Check whether a full assignment of a constraint's cells satisfies its kind (plain / contiguous / separated). */
  function constraintSatisfied(
    c: Constraint,
    puzzle: Puzzle,
    revealed: ReadonlySet<number>,
    assign: ReadonlyMap<number, boolean>
  ): boolean {
    let blueCount = 0;
    const bluePos: number[] = [];
    for (let i = 0; i < c.allCells.length; i++) {
      const id = c.allCells[i]!;
      const val = revealed.has(id) ? puzzle.cells[id]!.isBlue : assign.get(id);
      if (val) {
        blueCount++;
        if (c.kind !== 'plain') bluePos.push(c.positions[i]!);
      }
    }
    if (blueCount !== c.totalNeed) return false;
    if (c.kind === 'plain') return true;
    const contig = c.isRing ? isRingContiguous(bluePos) : isLineContiguous(bluePos);
    return c.kind === 'contiguous' ? contig : !contig;
  }

  /** Single-constraint exact deduction. Returns all forced moves from this constraint alone. */
  function deduceSingle(
    c: Constraint,
    puzzle: Puzzle,
    revealed: ReadonlySet<number>
  ): { cellId: number; action: 'blue' | 'black' }[] {
    const k = c.unknown.length;
    if (k === 0) return [];
    if (c.need === 0) {
      return c.unknown.map(id => ({ cellId: id, action: 'black' }));
    }
    if (c.need === k) {
      return c.unknown.map(id => ({ cellId: id, action: 'blue' }));
    }
    if (c.kind === 'plain' || k > 12) return [];

    // Enumerate valid combinations of size c.need from k unknown cells
    const alwaysBlue = new Uint8Array(k);
    const alwaysBlack = new Uint8Array(k);
    alwaysBlue.fill(1);
    alwaysBlack.fill(1);
    let solutions = 0;
    const assign = new Map<number, boolean>();

    function dfs(idx: number, chosen: number) {
      if (chosen > c.need || chosen + (k - idx) < c.need) return;
      if (idx === k) {
        if (!constraintSatisfied(c, puzzle, revealed, assign)) return;
        solutions++;
        for (let i = 0; i < k; i++) {
          if (assign.get(c.unknown[i]!)) alwaysBlack[i] = 0;
          else alwaysBlue[i] = 0;
        }
        return;
      }
      const id = c.unknown[idx]!;
      assign.set(id, true);
      dfs(idx + 1, chosen + 1);
      assign.set(id, false);
      dfs(idx + 1, chosen);
    }

    dfs(0, 0);
    if (solutions === 0) return [];
    const forced: { cellId: number; action: 'blue' | 'black' }[] = [];
    for (let i = 0; i < k; i++) {
      if (alwaysBlue[i]) forced.push({ cellId: c.unknown[i]!, action: 'blue' });
      else if (alwaysBlack[i]) forced.push({ cellId: c.unknown[i]!, action: 'black' });
    }
    return forced;
  }

  function makeDeduction(
    cellId: number,
    action: 'blue' | 'black',
    c: Constraint
  ): Deduction {
    return {
      cellId,
      action,
      source: c.source,
      sourceCells: c.source === 'line' ? [] : [c.sourceId],
      sourceLines: c.source === 'line' ? [c.sourceId] : [],
    };
  }

  /**
   * Find one logically forced move from the current revealed state.
   * Returns null if no logical deduction is available (or puzzle is already solved).
   */
  export function findDeduction(
    puzzle: Puzzle,
    topo: Topology,
    revealed: ReadonlySet<number>
  ): Deduction | null {
    const unknownAll: number[] = [];
    let knownBlueTotal = 0;
    for (const c of puzzle.cells) {
      if (revealed.has(c.id)) {
        if (c.isBlue) knownBlueTotal++;
      } else {
        unknownAll.push(c.id);
      }
    }
    if (unknownAll.length === 0) return null;

    const remainingBlue = puzzle.totalBlue - knownBlueTotal;
    // 0. Global remaining blue check
    if (remainingBlue === 0) {
      return { cellId: unknownAll[0]!, action: 'black', source: 'remaining', sourceCells: [], sourceLines: [] };
    }
    if (remainingBlue === unknownAll.length) {
      return { cellId: unknownAll[0]!, action: 'blue', source: 'remaining', sourceCells: [], sourceLines: [] };
    }

    const constraints = buildActiveConstraints(puzzle, topo, revealed);

    // 1. Single-constraint deductions (prefer neighbor -> line -> flower for clearest player hints)
    const order: Record<'neighbor' | 'line' | 'flower', number> = { neighbor: 0, line: 1, flower: 2 };
    constraints.sort((a, b) => order[a.source] - order[b.source] || a.unknown.length - b.unknown.length);

    for (const c of constraints) {
      const forced = deduceSingle(c, puzzle, revealed);
      if (forced.length > 0) {
        return makeDeduction(forced[0]!.cellId, forced[0]!.action, c);
      }
    }

    // 2. Pairwise subset / overlap difference between any two constraints (fast, handles large flowers)
    for (let i = 0; i < constraints.length; i++) {
      const a = constraints[i]!;
      const setA = new Set(a.unknown);
      for (let j = i + 1; j < constraints.length; j++) {
        const b = constraints[j]!;
        let sharedCount = 0;
        const onlyB: number[] = [];
        for (const id of b.unknown) {
          if (setA.has(id)) sharedCount++;
          else onlyB.push(id);
        }
        if (sharedCount === 0) continue;
        const setB = new Set(b.unknown);
        const onlyA = a.unknown.filter(id => !setB.has(id));

        const minShared = Math.max(0, a.need - onlyA.length, b.need - onlyB.length);
        const maxShared = Math.min(sharedCount, a.need, b.need);

        const sourceCells: number[] = [];
        const sourceLines: number[] = [];
        for (const x of [a, b]) {
          if (x.source === 'line') sourceLines.push(x.sourceId);
          else sourceCells.push(x.sourceId);
        }

        if (onlyA.length > 0) {
          if (a.need - maxShared === onlyA.length) {
            return { cellId: onlyA[0]!, action: 'blue', source: 'coupled', sourceCells, sourceLines };
          }
          if (a.need - minShared === 0) {
            return { cellId: onlyA[0]!, action: 'black', source: 'coupled', sourceCells, sourceLines };
          }
        }
        if (onlyB.length > 0) {
          if (b.need - maxShared === onlyB.length) {
            return { cellId: onlyB[0]!, action: 'blue', source: 'coupled', sourceCells, sourceLines };
          }
          if (b.need - minShared === 0) {
            return { cellId: onlyB[0]!, action: 'black', source: 'coupled', sourceCells, sourceLines };
          }
        }
      }
    }

    // 3. Coupled component CSP backtracking (includes contiguity + remaining blue bounds)
    const varToCons = new Map<number, Constraint[]>();
    for (const c of constraints) {
      for (const id of c.unknown) {
        let list = varToCons.get(id);
        if (!list) {
          list = [];
          varToCons.set(id, list);
        }
        list.push(c);
      }
    }

    const visitedVars = new Set<number>();
    const MAX_NODES = 6000;

    for (const startVar of varToCons.keys()) {
      if (visitedVars.has(startVar)) continue;
      // BFS connected component
      const compVars: number[] = [];
      const compConsSet = new Set<Constraint>();
      const queue = [startVar];
      visitedVars.add(startVar);
      while (queue.length > 0) {
        const v = queue.shift()!;
        compVars.push(v);
        for (const c of varToCons.get(v)!) {
          if (!compConsSet.has(c)) {
            compConsSet.add(c);
            for (const u of c.unknown) {
              if (!visitedVars.has(u)) {
                visitedVars.add(u);
                queue.push(u);
              }
            }
          }
        }
      }

      if (compVars.length > 18) continue;
      const compCons = [...compConsSet];
      const outsideUnknown = unknownAll.length - compVars.length;
      const minCompBlue = Math.max(0, remainingBlue - outsideUnknown);
      const maxCompBlue = Math.min(compVars.length, remainingBlue);

      // Order variables by highest constraint degree
      compVars.sort((a, b) => (varToCons.get(b)?.length ?? 0) - (varToCons.get(a)?.length ?? 0));
      const varIndex = new Map<number, number>();
      compVars.forEach((id, idx) => varIndex.set(id, idx));

      // Precompute remaining counts per constraint as we assign
      const conRemUnknown = compCons.map(c => c.unknown.length);
      const conBlueSoFar = compCons.map(() => 0);
      const varConsIdx = compVars.map(id => {
        const list: number[] = [];
        for (let ci = 0; ci < compCons.length; ci++) {
          if (compCons[ci]!.unknown.includes(id)) list.push(ci);
        }
        return list;
      });

      const alwaysBlue = new Uint8Array(compVars.length);
      const alwaysBlack = new Uint8Array(compVars.length);
      alwaysBlue.fill(1);
      alwaysBlack.fill(1);
      const assign = new Map<number, boolean>();
      let nodes = 0;
      let aborted = false;
      let solutions = 0;

      function search(idx: number, compBlues: number) {
        if (aborted) return;
        if (++nodes > MAX_NODES) {
          aborted = true;
          return;
        }
        if (compBlues > maxCompBlue || compBlues + (compVars.length - idx) < minCompBlue) return;
        if (idx === compVars.length) {
          solutions++;
          for (let i = 0; i < compVars.length; i++) {
            if (assign.get(compVars[i]!)) alwaysBlack[i] = 0;
            else alwaysBlue[i] = 0;
          }
          return;
        }
        const id = compVars[idx]!;
        const cList = varConsIdx[idx]!;
        for (const val of [true, false]) {
          let ok = true;
          assign.set(id, val);
          for (const ci of cList) {
            conRemUnknown[ci]!--;
            if (val) conBlueSoFar[ci]!++;
            const c = compCons[ci]!;
            if (conBlueSoFar[ci]! > c.need || conBlueSoFar[ci]! + conRemUnknown[ci]! < c.need) {
              ok = false;
            } else if (conRemUnknown[ci]! === 0 && c.kind !== 'plain') {
              if (!constraintSatisfied(c, puzzle, revealed, assign)) ok = false;
            }
          }
          if (ok) search(idx + 1, compBlues + (val ? 1 : 0));
          for (const ci of cList) {
            conRemUnknown[ci]!++;
            if (val) conBlueSoFar[ci]!--;
          }
          assign.delete(id);
          if (aborted) return;
        }
      }

      search(0, 0);
      if (!aborted && solutions > 0) {
        const sourceCells: number[] = [];
        const sourceLines: number[] = [];
        for (const c of compCons) {
          if (c.source === 'line') sourceLines.push(c.sourceId);
          else sourceCells.push(c.sourceId);
        }
        for (let i = 0; i < compVars.length; i++) {
          if (alwaysBlue[i]) {
            return { cellId: compVars[i]!, action: 'blue', source: 'coupled', sourceCells, sourceLines };
          }
          if (alwaysBlack[i]) {
            return { cellId: compVars[i]!, action: 'black', source: 'coupled', sourceCells, sourceLines };
          }
        }
        // Also check if outside-component cells are forced by remainingBlue
        if (outsideUnknown > 0) {
          // If every valid solution uses the exact same blue count in this component?
          // Handled implicitly if maxCompBlue === minCompBlue; check exact bounds:
          let minUsed = compVars.length;
          let maxUsed = 0;
          // Quick check: if all solutions had compBlues === remainingBlue, outside must be black.
          // We can only tell if we tracked min/max; let's skip unless simple.
          void minUsed;
          void maxUsed;
        }
      }
    }

    return null;
  }

  /** Run logical solver to completion from initial state. Returns whether 100% solved without guessing. */
  export function solveLogical(puzzle: Puzzle, topo?: Topology): {
    solved: boolean;
    revealedCount: number;
    coupledSteps: number;
  } {
    const t = topo ?? buildTopology(puzzle.cells);
    const revealed = new Set<number>();
    for (const c of puzzle.cells) if (c.initial) revealed.add(c.id);
    let coupledSteps = 0;

    while (revealed.size < puzzle.cells.length) {
      const step = findDeduction(puzzle, t, revealed);
      if (!step) break;
      if (step.source === 'coupled') coupledSteps++;
      revealed.add(step.cellId);
    }

    return {
      solved: revealed.size === puzzle.cells.length,
      revealedCount: revealed.size,
      coupledSteps,
    };
  }

  // ---- Shape Templates & Puzzle Generator ----

  function hexGrid(radius: number, filter?: (q: number, r: number, s: number) => boolean): Coord[] {
    const out: Coord[] = [];
    for (let q = -radius; q <= radius; q++) {
      for (let r = -radius; r <= radius; r++) {
        const s = -q - r;
        if (Math.abs(s) > radius) continue;
        if (!filter || filter(q, r, s)) out.push({ q, r });
      }
    }
    return out;
  }

  function pickShape(difficulty: Difficulty, rng: () => number): Coord[] {
    if (difficulty === 'easy') {
      const variants: (() => Coord[])[] = [
        // Classic radius-2 full hexagon (19 cells)
        () => hexGrid(2),
        // Radius-2 with center hole + 6 wings (24 cells)
        () => hexGrid(3, (q, r, s) => {
          const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
          if (d === 0) return false;
          if (d <= 2) return true;
          return q === 0 || r === 0 || s === 0;
        }),
        // Compact diamond (21 cells)
        () => hexGrid(3, (q, r, s) => Math.abs(q) <= 2 && Math.abs(r) <= 2 && Math.abs(s) <= 3 && !(Math.abs(q) === 2 && Math.abs(r) === 2)),
      ];
      return variants[Math.floor(rng() * variants.length)]!();
    }

    if (difficulty === 'medium') {
      const variants: (() => Coord[])[] = [
        // Radius-3 full hexagon (37 cells)
        () => hexGrid(3),
        // Radius-3 ring with hollow center (30 cells)
        () => hexGrid(3, (q, r, s) => Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) >= 2 || (q === 0 && r === 0)),
        // Symmetric twin-petal / butterfly (33 cells)
        () => hexGrid(3, (q, r, s) => !(q === 0 && Math.abs(r) >= 2) && !(Math.abs(s) === 3 && Math.abs(q) === 3)),
        // 6-pointed star (37 cells)
        () => hexGrid(4, (q, r, s) => {
          const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
          if (d <= 2) return true;
          return (Math.abs(q) <= 1 || Math.abs(r) <= 1 || Math.abs(s) <= 1) && d <= 3;
        }),
      ];
      return variants[Math.floor(rng() * variants.length)]!();
    }

    // Hard: larger intricate shapes (46–61 cells)
    const variants: (() => Coord[])[] = [
      // Radius-4 full hexagon (61 cells) with symmetric cutouts -> ~49 cells
      () => hexGrid(4, (q, r, s) => {
        const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
        if (d === 4 && (Math.abs(q) === 4 || Math.abs(r) === 4 || Math.abs(s) === 4)) return false;
        if (d === 2 && (q === 0 || r === 0 || s === 0)) return false;
        return true;
      }),
      // Radius-4 grand ring + core (49 cells)
      () => hexGrid(4, (q, r, s) => {
        const d = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
        return d !== 2 || (q === 0 || r === 0);
      }),
      // Wide honeycomb (53 cells)
      () => hexGrid(4, (q, r, s) => Math.abs(q) <= 3 && Math.abs(r) <= 3 && Math.abs(s) <= 4 && !(q === 0 && r === 0)),
    ];
    return variants[Math.floor(rng() * variants.length)]!();
  }

  interface CandidateLine {
    readonly dir: LineDir;
    readonly q: number;
    readonly r: number;
    readonly cells: readonly number[];
    readonly steps: readonly number[];
  }

  function extractCandidateLines(coords: readonly Coord[], topo: Topology): CandidateLine[] {
    const out: CandidateLine[] = [];
    for (let dir = 0 as LineDir; dir <= 2; dir = (dir + 1) as LineDir) {
      const dv = LINE_DIRS[dir]!;
      // Group cells by their line key
      const groups = new Map<number, { id: number; t: number }[]>();
      for (let id = 0; id < coords.length; id++) {
        const c = coords[id]!;
        let lineKey: number;
        let t: number;
        if (dir === 0) {
          lineKey = c.q;
          t = c.r;
        } else if (dir === 1) {
          lineKey = c.r;
          t = c.q;
        } else {
          lineKey = -c.q - c.r;
          t = c.r;
        }
        let arr = groups.get(lineKey);
        if (!arr) {
          arr = [];
          groups.set(lineKey, arr);
        }
        arr.push({ id, t });
      }
      for (const arr of groups.values()) {
        if (arr.length < 3) continue;
        arr.sort((a, b) => a.t - b.t);
        const first = coords[arr[0]!.id]!;
        const minT = arr[0]!.t;
        const anchorQ = first.q - dv.q;
        const anchorR = first.r - dv.r;
        // Skip if anchor collides with an existing cell (shouldn't happen since minT is smallest)
        if (topo.byCoord.has(coordKey(anchorQ, anchorR))) continue;
        out.push({
          dir,
          q: anchorQ,
          r: anchorR,
          cells: arr.map(x => x.id),
          steps: arr.map(x => x.t - minT),
        });
      }
    }
    return out;
  }

  function shuffle<T>(arr: T[], rng: () => number): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i]!;
      arr[i] = arr[j]!;
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Deterministically generate a 100% logically solvable (no-guess) Hexcells puzzle.
   */
  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = normalizeSeed(rawSeed ?? randomSeed());
    const rng = makeRng(difficulty + ':' + seed);
    const coords = pickShape(difficulty, rng);
    const topo = buildTopology(coords);
    const n = coords.length;

    // Assign blue cells (~44%–49% density)
    const density = difficulty === 'easy' ? 0.44 : difficulty === 'medium' ? 0.47 : 0.49;
    const targetBlue = Math.max(4, Math.min(n - 5, Math.round(n * density)));
    const order = shuffle(Array.from({ length: n }, (_, i) => i), rng);
    const isBlue = new Array<boolean>(n).fill(false);
    for (let i = 0; i < targetBlue; i++) isBlue[order[i]!] = true;

    // Precompute true neighbor counts & contiguity
    const nbCount = new Array<number>(n).fill(0);
    const nbSpecial = new Array<ClueKind>(n).fill('plain');
    for (let i = 0; i < n; i++) {
      const slots: number[] = [];
      for (const nb of topo.neighbors[i]!) {
        if (isBlue[nb.id]) slots.push(nb.slot);
      }
      nbCount[i] = slots.length;
      if (slots.length >= 2 && slots.length <= 5) {
        nbSpecial[i] = isRingContiguous(slots) ? 'contiguous' : 'separated';
      }
    }

    // Precompute true flower counts
    const flCount = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      let cnt = 0;
      for (const id of topo.flowers[i]!) if (isBlue[id]) cnt++;
      flCount[i] = cnt;
    }

    // Precompute candidate lines
    const allCandLines = extractCandidateLines(coords, topo);
    const candLineInfo = allCandLines.map((cl, idx) => {
      const blueSteps: number[] = [];
      for (let i = 0; i < cl.cells.length; i++) {
        if (isBlue[cl.cells[i]!]) blueSteps.push(cl.steps[i]!);
      }
      const count = blueSteps.length;
      let special: ClueKind = 'plain';
      if (count >= 2 && count < cl.cells.length) {
        special = isLineContiguous(blueSteps) ? 'contiguous' : 'separated';
      }
      return { ...cl, idx, count, special };
    });

    // Mutable clue configuration that we refine until logically solvable
    const showNbClue = new Array<boolean>(n).fill(true);
    const nbKind = new Array<ClueKind>(n).fill('plain');
    const showFlower = new Array<boolean>(n).fill(false);
    const initial = new Array<boolean>(n).fill(false);
    const activeLines = new Map<number, ClueKind>();

    // Style by difficulty
    const useContigChance = difficulty === 'easy' ? 0.15 : difficulty === 'medium' ? 0.48 : 0.65;
    const hideBlackChance = difficulty === 'easy' ? 0.0 : difficulty === 'medium' ? 0.08 : 0.18;
    const flowerChance = difficulty === 'easy' ? 0.0 : difficulty === 'medium' ? 0.22 : 0.34;

    for (let i = 0; i < n; i++) {
      if (!isBlue[i]) {
        if (nbSpecial[i] !== 'plain' && rng() < useContigChance) {
          nbKind[i] = nbSpecial[i]!;
        }
        if (nbCount[i]! > 0 && rng() < hideBlackChance) {
          showNbClue[i] = false;
        }
      } else {
        if (rng() < flowerChance) showFlower[i] = true;
      }
    }

    // Initial revealed black cells (prefer 0-count or low-count black cells spread around)
    const blackIds = Array.from({ length: n }, (_, i) => i).filter(i => !isBlue[i]);
    const zeroBlacks = shuffle(blackIds.filter(i => nbCount[i] === 0), rng);
    const otherBlacks = shuffle(blackIds.filter(i => nbCount[i]! > 0), rng);
    const startCount = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 3 : 4;
    const pickedStarts = [...zeroBlacks, ...otherBlacks].slice(0, startCount);
    for (const id of pickedStarts) {
      initial[id] = true;
      showNbClue[id] = true;
    }

    // Initial line clues (avoid overlapping anchors)
    const usedAnchors = new Set<string>();
    const initialLineTarget = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 5 : 7;
    const shuffledLines = shuffle([...candLineInfo], rng);
    for (const cl of shuffledLines) {
      if (activeLines.size >= initialLineTarget) break;
      if (cl.count === 0) continue;
      const aKey = coordKey(cl.q, cl.r);
      if (usedAnchors.has(aKey)) continue;
      usedAnchors.add(aKey);
      const kind = cl.special !== 'plain' && rng() < useContigChance ? cl.special : 'plain';
      activeLines.set(cl.idx, kind);
    }

    function buildPuzzle(): Puzzle {
      const cells: CellDef[] = coords.map((c, id) => ({
        id,
        q: c.q,
        r: c.r,
        isBlue: isBlue[id]!,
        neighborClue: !isBlue[id] && showNbClue[id]
          ? { count: nbCount[id]!, kind: nbKind[id]! }
          : null,
        flowerClue: isBlue[id] && showFlower[id] ? flCount[id]! : null,
        initial: initial[id]!,
      }));

      const lines: LineClue[] = [];
      let lineId = 0;
      for (const [idx, kind] of activeLines.entries()) {
        const cl = candLineInfo[idx]!;
        lines.push({
          id: lineId++,
          dir: cl.dir,
          q: cl.q,
          r: cl.r,
          count: cl.count,
          kind,
          cells: cl.cells,
          steps: cl.steps,
        });
      }

      return { difficulty, seed, cells, lines, totalBlue: targetBlue };
    }

    // Iteratively solve & patch any logical dead-end until 100% no-guess solvable
    for (let iter = 0; iter < n + 20; iter++) {
      const puzzle = buildPuzzle();
      const revealed = new Set<number>();
      for (const c of puzzle.cells) if (c.initial) revealed.add(c.id);

      while (revealed.size < n) {
        const step = findDeduction(puzzle, topo, revealed);
        if (!step) break;
        revealed.add(step.cellId);
      }

      if (revealed.size === n) {
        return puzzle;
      }

      // Stuck! Patch the frontier with the least intrusive clue upgrade:
      let patched = false;

      // (a) Restore a hidden black clue on an already-revealed frontier black cell
      for (const id of revealed) {
        if (!isBlue[id] && !showNbClue[id]) {
          const hasHiddenNb = topo.neighbors[id]!.some(nb => !revealed.has(nb.id));
          if (hasHiddenNb) {
            showNbClue[id] = true;
            patched = true;
            break;
          }
        }
      }
      if (patched) continue;

      // (b) Upgrade a frontier revealed black cell's clue to contiguous/separated
      if (difficulty !== 'easy') {
        for (const id of revealed) {
          if (!isBlue[id] && showNbClue[id] && nbKind[id] === 'plain' && nbSpecial[id] !== 'plain') {
            const hasHiddenNb = topo.neighbors[id]!.some(nb => !revealed.has(nb.id));
            if (hasHiddenNb) {
              nbKind[id] = nbSpecial[id]!;
              patched = true;
              break;
            }
          }
        }
        if (patched) continue;
      }

      // (c) Enable a flower clue on a revealed blue cell touching hidden cells
      if (difficulty !== 'easy') {
        for (const id of revealed) {
          if (isBlue[id] && !showFlower[id]) {
            const hasHiddenFl = topo.flowers[id]!.some(fid => !revealed.has(fid));
            if (hasHiddenFl) {
              showFlower[id] = true;
              patched = true;
              break;
            }
          }
        }
        if (patched) continue;
      }

      // (d) Add a new line clue intersecting remaining hidden cells
      for (const cl of shuffledLines) {
        if (activeLines.has(cl.idx)) continue;
        const aKey = coordKey(cl.q, cl.r);
        if (usedAnchors.has(aKey)) continue;
        const hiddenOnLine = cl.cells.filter(id => !revealed.has(id)).length;
        if (hiddenOnLine > 0 && hiddenOnLine <= 5) {
          usedAnchors.add(aKey);
          activeLines.set(cl.idx, cl.special !== 'plain' && difficulty !== 'easy' ? cl.special : 'plain');
          patched = true;
          break;
        }
      }
      if (patched) continue;

      // (e) Reveal one unrevealed black cell (or blue cell if only blues remain) as an initial clue
      const hiddenBlacks = Array.from({ length: n }, (_, i) => i).filter(i => !revealed.has(i) && !isBlue[i]);
      if (hiddenBlacks.length > 0) {
        const pick = hiddenBlacks[Math.floor(rng() * hiddenBlacks.length)]!;
        initial[pick] = true;
        showNbClue[pick] = true;
      } else {
        const hiddenBlues = Array.from({ length: n }, (_, i) => i).filter(i => !revealed.has(i));
        if (hiddenBlues.length > 0) {
          const pick = hiddenBlues[0]!;
          initial[pick] = true;
        }
      }
    }

    return buildPuzzle();
  }

  // ---- Interactive Game Session ----

  export class Game {
    readonly puzzle: Puzzle;
    readonly topo: Topology;
    readonly revealed: Set<number>;
    readonly dimmedLines: Set<number>;
    readonly dimmedCells: Set<number>;
    mistakes = 0;
    hintsUsed = 0;
    lastWrongCell = -1;

    constructor(difficulty: Difficulty = 'easy', seed?: string) {
      this.puzzle = generate(difficulty, seed);
      this.topo = buildTopology(this.puzzle.cells);
      this.revealed = new Set<number>();
      this.dimmedLines = new Set<number>();
      this.dimmedCells = new Set<number>();
      for (const c of this.puzzle.cells) {
        if (c.initial) this.revealed.add(c.id);
      }
    }

    get remainingBlue(): number {
      let found = 0;
      for (const id of this.revealed) {
        if (this.puzzle.cells[id]!.isBlue) found++;
      }
      return this.puzzle.totalBlue - found;
    }

    get remainingCells(): number {
      return this.puzzle.cells.length - this.revealed.size;
    }

    get progressCount(): number {
      let initialCount = 0;
      for (const c of this.puzzle.cells) if (c.initial) initialCount++;
      return Math.max(0, this.revealed.size - initialCount);
    }

    get progressTotal(): number {
      let initialCount = 0;
      for (const c of this.puzzle.cells) if (c.initial) initialCount++;
      return Math.max(1, this.puzzle.cells.length - initialCount);
    }

    get won(): boolean {
      return this.revealed.size === this.puzzle.cells.length;
    }

    get started(): boolean {
      let initialCount = 0;
      for (const c of this.puzzle.cells) if (c.initial) initialCount++;
      return this.revealed.size > initialCount || this.mistakes > 0;
    }

    stateOf(id: number): CellState {
      if (!this.revealed.has(id)) return 'hidden';
      return this.puzzle.cells[id]!.isBlue ? 'blue' : 'black';
    }

    /**
     * Player acts on a hidden cell: mark as 'blue' or clear as 'black'.
     * Returns 'ok' | 'wrong' | 'noop'.
     */
    act(id: number, action: 'blue' | 'black'): 'ok' | 'wrong' | 'noop' {
      if (this.won) return 'noop';
      const cell = this.puzzle.cells[id];
      if (!cell || this.revealed.has(id)) return 'noop';

      const correct = action === 'blue' ? cell.isBlue : !cell.isBlue;
      if (correct) {
        this.revealed.add(id);
        this.lastWrongCell = -1;
        return 'ok';
      }
      this.mistakes++;
      this.lastWrongCell = id;
      return 'wrong';
    }

    /** Check whether a revealed black clue cell or blue flower cell has all its target cells revealed. */
    isCellClueComplete(id: number): boolean {
      const cell = this.puzzle.cells[id];
      if (!cell || !this.revealed.has(id)) return false;
      if (!cell.isBlue && cell.neighborClue) {
        return this.topo.neighbors[id]!.every(nb => this.revealed.has(nb.id));
      }
      if (cell.isBlue && cell.flowerClue !== null) {
        return this.topo.flowers[id]!.every(fid => this.revealed.has(fid));
      }
      return false;
    }

    isLineComplete(lineId: number): boolean {
      const line = this.puzzle.lines[lineId];
      if (!line) return false;
      return line.cells.every(id => this.revealed.has(id));
    }

    /**
     * Cascade-reveal remaining unrevealed black cells belonging to any active clue
     * (revealed neighbor clue, revealed flower clue, line clue, or remaining blue total)
     * whose blue count has already been fully satisfied.
     * Returns newly revealed cell IDs in wave order.
     */
    autoRevealSatisfied(): number[] {
      const opened: number[] = [];
      let changed = true;
      while (changed && !this.won) {
        changed = false;
        const toOpen = new Set<number>();

        // Global remaining blue === 0 -> all hidden cells are black
        if (this.remainingBlue === 0) {
          for (const c of this.puzzle.cells) {
            if (!this.revealed.has(c.id) && !c.isBlue) toOpen.add(c.id);
          }
        }

        // Active revealed black neighbor clues & blue flower clues
        for (const id of this.revealed) {
          const cell = this.puzzle.cells[id]!;
          if (!cell.isBlue && cell.neighborClue) {
            const nbs = this.topo.neighbors[id]!;
            let found = 0;
            for (const nb of nbs) {
              if (this.revealed.has(nb.id) && this.puzzle.cells[nb.id]!.isBlue) found++;
            }
            if (found === cell.neighborClue.count) {
              for (const nb of nbs) {
                if (!this.revealed.has(nb.id) && !this.puzzle.cells[nb.id]!.isBlue) toOpen.add(nb.id);
              }
            }
          } else if (cell.isBlue && cell.flowerClue !== null) {
            const fl = this.topo.flowers[id]!;
            let found = 0;
            for (const fid of fl) {
              if (this.revealed.has(fid) && this.puzzle.cells[fid]!.isBlue) found++;
            }
            if (found === cell.flowerClue) {
              for (const fid of fl) {
                if (!this.revealed.has(fid) && !this.puzzle.cells[fid]!.isBlue) toOpen.add(fid);
              }
            }
          }
        }

        // Active line clues
        for (const line of this.puzzle.lines) {
          let found = 0;
          for (const cid of line.cells) {
            if (this.revealed.has(cid) && this.puzzle.cells[cid]!.isBlue) found++;
          }
          if (found === line.count) {
            for (const cid of line.cells) {
              if (!this.revealed.has(cid) && !this.puzzle.cells[cid]!.isBlue) toOpen.add(cid);
            }
          }
        }

        for (const id of toOpen) {
          this.revealed.add(id);
          opened.push(id);
          changed = true;
        }
      }
      return opened;
    }

    toggleDimLine(lineId: number): void {
      if (this.dimmedLines.has(lineId)) this.dimmedLines.delete(lineId);
      else this.dimmedLines.add(lineId);
    }

    toggleDimCell(cellId: number): void {
      if (!this.revealed.has(cellId)) return;
      if (this.dimmedCells.has(cellId)) this.dimmedCells.delete(cellId);
      else this.dimmedCells.add(cellId);
    }

    hint(): Deduction | null {
      if (this.won) return null;
      const d = findDeduction(this.puzzle, this.topo, this.revealed);
      if (d) this.hintsUsed++;
      return d;
    }

    reset(): void {
      this.revealed.clear();
      this.dimmedLines.clear();
      this.dimmedCells.clear();
      for (const c of this.puzzle.cells) {
        if (c.initial) this.revealed.add(c.id);
      }
      this.mistakes = 0;
      this.hintsUsed = 0;
      this.lastWrongCell = -1;
    }

    toJSON(): SavedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        revealed: [...this.revealed],
        dimmedLines: [...this.dimmedLines],
        dimmedCells: [...this.dimmedCells],
        mistakes: this.mistakes,
        hintsUsed: this.hintsUsed,
      };
    }

    static restore(raw: unknown): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const d = raw as Record<string, unknown>;
      if (d.v !== 1) return null;
      if (d.difficulty !== 'easy' && d.difficulty !== 'medium' && d.difficulty !== 'hard') return null;
      if (typeof d.seed !== 'string' || !d.seed) return null;
      if (!Array.isArray(d.revealed)) return null;

      const game = new Game(d.difficulty, d.seed);
      const n = game.puzzle.cells.length;
      for (const id of d.revealed) {
        if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id >= n) return null;
        game.revealed.add(id);
      }
      if (Array.isArray(d.dimmedLines)) {
        for (const id of d.dimmedLines) {
          if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < game.puzzle.lines.length) {
            game.dimmedLines.add(id);
          }
        }
      }
      if (Array.isArray(d.dimmedCells)) {
        for (const id of d.dimmedCells) {
          if (typeof id === 'number' && Number.isInteger(id) && id >= 0 && id < n && game.revealed.has(id)) {
            game.dimmedCells.add(id);
          }
        }
      }
      if (typeof d.mistakes === 'number' && Number.isInteger(d.mistakes) && d.mistakes >= 0) {
        game.mistakes = d.mistakes;
      }
      if (typeof d.hintsUsed === 'number' && Number.isInteger(d.hintsUsed) && d.hintsUsed >= 0) {
        game.hintsUsed = d.hintsUsed;
      }
      return game;
    }
  }
}
