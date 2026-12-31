// Clues: original pure-text logic deduction puzzle inspired by Zebra / Clues by Sam.
// Uses exact 2^N bitmask enumeration (N <= 16) to guarantee 100% pure-logic solvability with zero guessing.

namespace Clues {
  export type Difficulty = PuzzleCore.Difficulty;

  export type ClueKind =
    | 'neigh_count'
    | 'row_count'
    | 'col_count'
    | 'row_conn'
    | 'col_conn'
    | 'more_row'
    | 'more_col'
    | 'equal_row'
    | 'equal_col'
    | 'pair_same'
    | 'pair_diff'
    | 'corners_count'
    | 'total_count'
    | 'dir_above'
    | 'dir_below'
    | 'dir_left'
    | 'dir_right';

  export interface ClueSpec {
    readonly kind: ClueKind;
    readonly a: number; // target cell / row / col
    readonly b: number; // secondary cell / row / col
    readonly k: number; // count value if applicable
  }

  export interface CluesPuzzle {
    readonly cols: number;
    readonly rows: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly solutionMask: number; // bit i = 1 => Criminal, 0 => Innocent
    readonly initialRevealed: readonly number[];
    readonly clues: readonly ClueSpec[]; // one truthful clue per card
  }

  export interface ForcedDeduction {
    readonly index: number;
    readonly isCriminal: boolean;
  }

  const CONFIG: Record<Difficulty, {
    cols: number; rows: number; startCards: number; banExtremes: boolean; multiClueWeight: number;
  }> = {
    easy: { cols: 3, rows: 4, startCards: 1, banExtremes: false, multiClueWeight: 40 },
    medium: { cols: 4, rows: 4, startCards: 2, banExtremes: true, multiClueWeight: 100 },
    hard: { cols: 4, rows: 4, startCards: 2, banExtremes: true, multiClueWeight: 160 },
  };

  function popcount(x: number): number {
    let v = x;
    let c = 0;
    while (v) { v &= v - 1; c++; }
    return c;
  }

  function neighborsMask(cols: number, rows: number, idx: number): number {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    let m = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          m |= 1 << (nr * cols + nc);
        }
      }
    }
    return m;
  }

  function rowMask(cols: number, r: number): number {
    let m = 0;
    for (let c = 0; c < cols; c++) m |= 1 << (r * cols + c);
    return m;
  }

  function colMask(cols: number, rows: number, c: number): number {
    let m = 0;
    for (let r = 0; r < rows; r++) m |= 1 << (r * cols + c);
    return m;
  }

  function dirMask(cols: number, rows: number, idx: number, dir: 'above' | 'below' | 'left' | 'right'): number {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    let m = 0;
    if (dir === 'above') { for (let rr = 0; rr < r; rr++) m |= 1 << (rr * cols + c); }
    if (dir === 'below') { for (let rr = r + 1; rr < rows; rr++) m |= 1 << (rr * cols + c); }
    if (dir === 'left') { for (let cc = 0; cc < c; cc++) m |= 1 << (r * cols + cc); }
    if (dir === 'right') { for (let cc = c + 1; cc < cols; cc++) m |= 1 << (r * cols + cc); }
    return m;
  }

  function isLineConnected(bits: number[]): boolean {
    let seen = false;
    let ended = false;
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === 1) {
        if (ended) return false;
        seen = true;
      } else if (seen) {
        ended = true;
      }
    }
    return true;
  }

  export function evalClue(cols: number, rows: number, clue: ClueSpec, world: number): boolean {
    switch (clue.kind) {
      case 'neigh_count':
        return popcount(world & neighborsMask(cols, rows, clue.a)) === clue.k;
      case 'row_count':
        return popcount(world & rowMask(cols, clue.a)) === clue.k;
      case 'col_count':
        return popcount(world & colMask(cols, rows, clue.a)) === clue.k;
      case 'row_conn': {
        const bits: number[] = [];
        for (let c = 0; c < cols; c++) bits.push((world >>> (clue.a * cols + c)) & 1);
        return isLineConnected(bits);
      }
      case 'col_conn': {
        const bits: number[] = [];
        for (let r = 0; r < rows; r++) bits.push((world >>> (r * cols + clue.a)) & 1);
        return isLineConnected(bits);
      }
      case 'more_row':
        return popcount(world & rowMask(cols, clue.a)) > popcount(world & rowMask(cols, clue.b));
      case 'more_col':
        return popcount(world & colMask(cols, rows, clue.a)) > popcount(world & colMask(cols, rows, clue.b));
      case 'equal_row':
        return popcount(world & rowMask(cols, clue.a)) === popcount(world & rowMask(cols, clue.b));
      case 'equal_col':
        return popcount(world & colMask(cols, rows, clue.a)) === popcount(world & colMask(cols, rows, clue.b));
      case 'pair_same':
        return ((world >>> clue.a) & 1) === ((world >>> clue.b) & 1);
      case 'pair_diff':
        return ((world >>> clue.a) & 1) !== ((world >>> clue.b) & 1);
      case 'corners_count': {
        const cm = (1 << 0) | (1 << (cols - 1)) | (1 << ((rows - 1) * cols)) | (1 << (rows * cols - 1));
        return popcount(world & cm) === clue.k;
      }
      case 'total_count':
        return popcount(world) === clue.k;
      case 'dir_above':
        return popcount(world & dirMask(cols, rows, clue.a, 'above')) === clue.k;
      case 'dir_below':
        return popcount(world & dirMask(cols, rows, clue.a, 'below')) === clue.k;
      case 'dir_left':
        return popcount(world & dirMask(cols, rows, clue.a, 'left')) === clue.k;
      case 'dir_right':
        return popcount(world & dirMask(cols, rows, clue.a, 'right')) === clue.k;
    }
  }

  function countArea(cols: number, rows: number, clue: ClueSpec): number | null {
    switch (clue.kind) {
      case 'neigh_count': return neighborsMask(cols, rows, clue.a);
      case 'row_count': return rowMask(cols, clue.a);
      case 'col_count': return colMask(cols, rows, clue.a);
      case 'corners_count': return 1 | (1 << (cols - 1)) | (1 << ((rows - 1) * cols)) | (1 << (rows * cols - 1));
      case 'total_count': return (1 << (rows * cols)) - 1;
      case 'dir_above': return dirMask(cols, rows, clue.a, 'above');
      case 'dir_below': return dirMask(cols, rows, clue.a, 'below');
      case 'dir_left': return dirMask(cols, rows, clue.a, 'left');
      case 'dir_right': return dirMask(cols, rows, clue.a, 'right');
      default: return null;
    }
  }

  function makePredicate(cols: number, rows: number, clue: ClueSpec): (world: number) => boolean {
    const area = countArea(cols, rows, clue);
    if (area !== null) return w => popcount(w & area) === clue.k;
    if (clue.kind === 'more_row') {
      const ma = rowMask(cols, clue.a);
      const mb = rowMask(cols, clue.b);
      return w => popcount(w & ma) > popcount(w & mb);
    }
    if (clue.kind === 'more_col') {
      const ma = colMask(cols, rows, clue.a);
      const mb = colMask(cols, rows, clue.b);
      return w => popcount(w & ma) > popcount(w & mb);
    }
    if (clue.kind === 'equal_row') {
      const ma = rowMask(cols, clue.a);
      const mb = rowMask(cols, clue.b);
      return w => popcount(w & ma) === popcount(w & mb);
    }
    if (clue.kind === 'equal_col') {
      const ma = colMask(cols, rows, clue.a);
      const mb = colMask(cols, rows, clue.b);
      return w => popcount(w & ma) === popcount(w & mb);
    }
    if (clue.kind === 'pair_same') {
      const a = clue.a;
      const b = clue.b;
      return w => ((w >>> a) & 1) === ((w >>> b) & 1);
    }
    if (clue.kind === 'pair_diff') {
      const a = clue.a;
      const b = clue.b;
      return w => ((w >>> a) & 1) !== ((w >>> b) & 1);
    }
    return w => evalClue(cols, rows, clue, w);
  }

  function buildCandidatePool(cols: number, rows: number, sol: number): ClueSpec[] {
    const n = cols * rows;
    const pool: ClueSpec[] = [];

    for (let i = 0; i < n; i++) {
      const k = popcount(sol & neighborsMask(cols, rows, i));
      pool.push({ kind: 'neigh_count', a: i, b: 0, k });

      const r = Math.floor(i / cols);
      const c = i % cols;
      if (r >= 2) pool.push({ kind: 'dir_above', a: i, b: 0, k: popcount(sol & dirMask(cols, rows, i, 'above')) });
      if (rows - 1 - r >= 2) pool.push({ kind: 'dir_below', a: i, b: 0, k: popcount(sol & dirMask(cols, rows, i, 'below')) });
      if (c >= 2) pool.push({ kind: 'dir_left', a: i, b: 0, k: popcount(sol & dirMask(cols, rows, i, 'left')) });
      if (cols - 1 - c >= 2) pool.push({ kind: 'dir_right', a: i, b: 0, k: popcount(sol & dirMask(cols, rows, i, 'right')) });
    }

    for (let r = 0; r < rows; r++) {
      const k = popcount(sol & rowMask(cols, r));
      pool.push({ kind: 'row_count', a: r, b: 0, k });
      if (k >= 2 && k < cols) {
        const c: ClueSpec = { kind: 'row_conn', a: r, b: 0, k: 0 };
        if (evalClue(cols, rows, c, sol)) pool.push(c);
      }
    }

    for (let c = 0; c < cols; c++) {
      const k = popcount(sol & colMask(cols, rows, c));
      pool.push({ kind: 'col_count', a: c, b: 0, k });
      if (k >= 2 && k < rows) {
        const cl: ClueSpec = { kind: 'col_conn', a: c, b: 0, k: 0 };
        if (evalClue(cols, rows, cl, sol)) pool.push(cl);
      }
    }

    for (let r1 = 0; r1 < rows; r1++) {
      for (let r2 = r1 + 1; r2 < rows; r2++) {
        const k1 = popcount(sol & rowMask(cols, r1));
        const k2 = popcount(sol & rowMask(cols, r2));
        if (k1 > k2) pool.push({ kind: 'more_row', a: r1, b: r2, k: 0 });
        else if (k2 > k1) pool.push({ kind: 'more_row', a: r2, b: r1, k: 0 });
        else pool.push({ kind: 'equal_row', a: r1, b: r2, k: 0 });
      }
    }

    for (let c1 = 0; c1 < cols; c1++) {
      for (let c2 = c1 + 1; c2 < cols; c2++) {
        const k1 = popcount(sol & colMask(cols, rows, c1));
        const k2 = popcount(sol & colMask(cols, rows, c2));
        if (k1 > k2) pool.push({ kind: 'more_col', a: c1, b: c2, k: 0 });
        else if (k2 > k1) pool.push({ kind: 'more_col', a: c2, b: c1, k: 0 });
        else pool.push({ kind: 'equal_col', a: c1, b: c2, k: 0 });
      }
    }

    // Pairs (orthogonal or knight-step pairs so they feel cohesive)
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const same = ((sol >>> i) & 1) === ((sol >>> j) & 1);
        pool.push({ kind: same ? 'pair_same' : 'pair_diff', a: i, b: j, k: 0 });
      }
    }

    const cm = (1 << 0) | (1 << (cols - 1)) | (1 << ((rows - 1) * cols)) | (1 << (rows * cols - 1));
    pool.push({ kind: 'corners_count', a: 0, b: 0, k: popcount(sol & cm) });
    pool.push({ kind: 'total_count', a: 0, b: 0, k: popcount(sol) });

    return pool;
  }

  function forcedFromWorlds(n: number, worlds: Int32Array, len: number, revealedMask: number): ForcedDeduction[] {
    if (len === 0) return [];
    const full = (1 << n) - 1;
    let allOne = full;
    let allZero = full;
    for (let i = 0; i < len; i++) {
      const w = worlds[i]!;
      allOne &= w;
      allZero &= (~w) & full;
      if ((allOne | allZero) === 0) break;
    }
    const out: ForcedDeduction[] = [];
    for (let i = 0; i < n; i++) {
      const bit = 1 << i;
      if (revealedMask & bit) continue;
      if (allOne & bit) out.push({ index: i, isCriminal: true });
      else if (allZero & bit) out.push({ index: i, isCriminal: false });
    }
    return out;
  }

  function visibleEvidence(puzzle: CluesPuzzle, revealed: readonly boolean[]) {
    let revealedMask = 0;
    const rules = [];
    for (let i = 0; i < puzzle.cols * puzzle.rows; i++) {
      if (!revealed[i]) continue;
      revealedMask |= 1 << i;
      rules.push({ index: i, test: makePredicate(puzzle.cols, puzzle.rows, puzzle.clues[i]!) });
    }
    return { revealedMask, knownOne: puzzle.solutionMask & revealedMask, rules };
  }

  export function computeForced(puzzle: CluesPuzzle, revealed: readonly boolean[]): ForcedDeduction[] {
    const n = puzzle.cols * puzzle.rows;
    const totalWorlds = 1 << n;
    const { revealedMask, knownOne, rules } = visibleEvidence(puzzle, revealed);
    const full = totalWorlds - 1;
    let allOne = full;
    let allZero = full;
    let count = 0;

    for (let w = 0; w < totalWorlds; w++) {
      if ((w & revealedMask) !== knownOne) continue;
      let ok = true;
      for (let p = 0; p < rules.length; p++) {
        if (!rules[p]!.test(w)) { ok = false; break; }
      }
      if (!ok) continue;
      count++;
      allOne &= w;
      allZero &= (~w) & full;
      if (((allOne | allZero) & ~revealedMask) === 0) break;
    }

    if (count === 0) return [];
    const out: ForcedDeduction[] = [];
    for (let i = 0; i < n; i++) {
      const bit = 1 << i;
      if (revealedMask & bit) continue;
      if (allOne & bit) out.push({ index: i, isCriminal: true });
      else if (allZero & bit) out.push({ index: i, isCriminal: false });
    }
    return out;
  }

  export interface Hint extends ForcedDeduction {
    initial: number;
    steps: { index: number; remaining: number; counts: number[] }[];
  }

  export function getHint(puzzle: CluesPuzzle, revealed: readonly boolean[]): Hint | null {
    const forced = computeForced(puzzle, revealed)[0];
    if (!forced) return null;
    const { revealedMask, knownOne, rules } = visibleEvidence(puzzle, revealed);
    const { cols, rows, clues } = puzzle;
    const bit = 1 << forced.index;
    const contrary = [];
    for (let w = 0; w < (1 << (cols * rows)); w++) {
      if ((w & revealedMask) === knownOne && Boolean(w & bit) !== forced.isCriminal) contrary.push(w);
    }
    const proof = PuzzleCore.traceContradiction(contrary, rules, (rule, w) => rule.test(w));
    const steps = proof.map(({ rule, remaining, eliminated }) => {
      const area = countArea(cols, rows, clues[rule.index]!);
      // At a contradiction, every surviving assignment fails the final clue.
      const counts = remaining || area === null ? [] :
        Array.from(new Set(eliminated.map(w => popcount(w & area)))).sort((a, b) => a - b);
      return { index: rule.index, remaining, counts };
    });
    return { ...forced, initial: contrary.length, steps };
  }

  export function formatHint(puzzle: CluesPuzzle, hint: Hint, tx: CluesMessages): string {
    const names = tx.names.split(',');
    const who = `${names[hint.index % names.length]} (${coordLabel(puzzle.cols, hint.index)})`;
    const lines = [tx.hintAssume.replace('{name}', who)
      .replace('{role}', hint.isCriminal ? tx.innocent : tx.criminal).replace('{n}', String(hint.initial))];
    for (const { index, remaining, counts } of hint.steps) {
      const clue = puzzle.clues[index]!;
      lines.push(`${coordLabel(puzzle.cols, index)} · ${formatClue(puzzle.cols, clue, tx)}`);
      if (counts.length) lines.push(tx.hintCounts.replace('{counts}', counts.join(', ')).replace('{k}', String(clue.k)));
      lines.push(`→ ${tx.hintLeft.replace('{n}', String(remaining))}`);
    }
    lines.push(tx.hintMsg.replace('{name}', who).replace('{role}', hint.isCriminal ? tx.criminal : tx.innocent));
    return lines.join('\n');
  }

  export function verifyNoGuess(puzzle: CluesPuzzle): boolean {
    const n = puzzle.cols * puzzle.rows;
    const rev = new Array<boolean>(n).fill(false);
    for (const idx of puzzle.initialRevealed) rev[idx] = true;
    let revCount = puzzle.initialRevealed.length;

    while (revCount < n) {
      const forced = computeForced(puzzle, rev);
      if (forced.length === 0) return false;
      for (const f of forced) {
        const truth = ((puzzle.solutionMask >>> f.index) & 1) === 1;
        if (f.isCriminal !== truth) return false;
        if (!rev[f.index]) {
          rev[f.index] = true;
          revCount++;
        }
      }
    }
    return true;
  }

  function clueKey(c: ClueSpec): string {
    return `${c.kind}:${c.a}:${c.b}:${c.k}`;
  }

  function isExtremeClue(cols: number, rows: number, c: ClueSpec): boolean {
    if (c.kind === 'row_count') return c.k === 0 || c.k === cols;
    if (c.kind === 'col_count') return c.k === 0 || c.k === rows;
    if (c.kind === 'corners_count') return c.k === 0 || c.k === 4;
    if (c.kind === 'neigh_count') {
      const maxN = popcount(neighborsMask(cols, rows, c.a));
      return c.k === 0 || c.k === maxN;
    }
    if (c.kind === 'dir_above') return c.k === 0 || c.k === popcount(dirMask(cols, rows, c.a, 'above'));
    if (c.kind === 'dir_below') return c.k === 0 || c.k === popcount(dirMask(cols, rows, c.a, 'below'));
    if (c.kind === 'dir_left') return c.k === 0 || c.k === popcount(dirMask(cols, rows, c.a, 'left'));
    if (c.kind === 'dir_right') return c.k === 0 || c.k === popcount(dirMask(cols, rows, c.a, 'right'));
    return false;
  }

  // Returns how many of `forced` would ALREADY be forced by this single clue alone (ignoring all previous clues).
  function countForcedAlone(
    totalWorlds: number,
    revealedMask: number,
    knownOne: number,
    pred: (w: number) => boolean,
    forced: readonly ForcedDeduction[],
  ): number {
    let aloneCount = 0;
    for (let fi = 0; fi < forced.length; fi++) {
      const f = forced[fi]!;
      const oppositeBit = f.isCriminal ? 0 : 1;
      let hasCounterexample = false;
      for (let w = 0; w < totalWorlds; w++) {
        if ((w & revealedMask) !== knownOne) continue;
        if (((w >>> f.index) & 1) !== oppositeBit) continue;
        if (pred(w)) {
          hasCounterexample = true;
          break;
        }
      }
      if (!hasCounterexample) aloneCount++;
    }
    return aloneCount;
  }

  export function generate(difficulty: Difficulty, seed?: string): CluesPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`clues:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const { cols, rows, startCards, banExtremes, multiClueWeight } = cfg;
    const n = cols * rows;
    const totalWorlds = 1 << n;

    let bestFallback: CluesPuzzle | null = null;
    let bestFallbackCombo = -1;

    for (let attempt = 0; attempt < 24; attempt++) {
      // Balanced criminal count (between ~35% and ~65%)
      let sol = 0;
      const minCrim = Math.floor(n * 0.35);
      const maxCrim = Math.ceil(n * 0.65);
      for (let g = 0; g < 20; g++) {
        let m = 0;
        for (let i = 0; i < n; i++) if (rng() < 0.5) m |= 1 << i;
        const pc = popcount(m);
        if (pc >= minCrim && pc <= maxCrim) { sol = m; break; }
      }

      const startOrder = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
      const initialRevealed = startOrder.slice(0, startCards);
      let revealedMask = 0;
      let knownOne = 0;
      const revealedList: number[] = [];
      for (const idx of initialRevealed) {
        revealedMask |= 1 << idx;
        if ((sol >>> idx) & 1) knownOne |= 1 << idx;
        revealedList.push(idx);
      }

      const clues: (ClueSpec | null)[] = new Array(n).fill(null);
      const usedKeys = new Set<string>();

      // Maintain surviving worlds in a compact typed array
      let worlds: Int32Array = new Int32Array(totalWorlds >>> startCards);
      let wLen = 0;
      for (let w = 0; w < totalWorlds; w++) {
        if ((w & revealedMask) === knownOne) worlds[wLen++] = w;
      }

      const rawPool = buildCandidatePool(cols, rows, sol);
      const filteredPool = banExtremes
        ? rawPool.filter(c => !isExtremeClue(cols, rows, c))
        : rawPool;
      const pool = PuzzleCore.shuffle(filteredPool, rng);
      const poolPreds = pool.map(c => makePredicate(cols, rows, c));

      let comboSteps = 0;
      let failed = false;
      while (revealedList.length < n) {
        // Check if any unrevealed card is already forced
        const already = forcedFromWorlds(n, worlds, wLen, revealedMask);
        if (already.length > 0) {
          for (const f of already) {
            if (!(revealedMask & (1 << f.index))) {
              revealedMask |= 1 << f.index;
              if ((sol >>> f.index) & 1) knownOne |= 1 << f.index;
              revealedList.push(f.index);
            }
          }
          continue;
        }

        // Find a revealed card that has not yet been assigned a clue
        const openSlots = revealedList.filter(idx => clues[idx] === null);
        if (openSlots.length === 0) { failed = true; break; }
        const speaker = openSlots[Math.floor(rng() * openSlots.length)]!;
        const canStageSetupClue = openSlots.length >= 2 && difficulty !== 'easy';

        let bestIdx = -1;
        let bestScore = -1e9;
        let bestFiltered: Int32Array | null = null;
        let bestFilteredLen = 0;
        let bestWasCombo = false;
        let sampled = 0;
        const startScan = Math.floor(rng() * pool.length);

        for (let step = 0; step < pool.length && sampled < 70; step++) {
          const pi = (startScan + step) % pool.length;
          const cand = pool[pi]!;
          const key = clueKey(cand);
          if (usedKeys.has(key)) continue;

          // Ban trivial 1-hop pair giveaways whenever EITHER person is already revealed!
          if ((cand.kind === 'pair_same' || cand.kind === 'pair_diff')
            && ((revealedMask & (1 << cand.a)) || (revealedMask & (1 << cand.b)))) continue;

          sampled++;

          const pred = poolPreds[pi]!;
          const nextW = new Int32Array(wLen);
          let nextLen = 0;
          for (let i = 0; i < wLen; i++) {
            const w = worlds[i]!;
            if (pred(w)) nextW[nextLen++] = w;
          }
          if (nextLen === wLen || nextLen === 0) continue;

          const forced = forcedFromWorlds(n, nextW, nextLen, revealedMask);
          const fCount = forced.length;
          // Without a new speaker there would be nowhere to place the next clue.
          if (openSlots.length === 1 && fCount === 0) continue;
          const reduction = 1 - nextLen / wLen;

          let score = 0;
          let isCombo = false;

          if (fCount > 0) {
            const alone = countForcedAlone(totalWorlds, revealedMask, knownOne, pred, forced);
            const comboCount = fCount - alone;
            isCombo = comboCount > 0 && alone === 0;

            if (isCombo) {
              // True multi-clue deduction: NONE of the forced cards were given away by this clue alone!
              score = 120 + multiClueWeight - Math.abs(fCount - 1) * 14 + reduction * 15;
            } else if (comboCount > 0) {
              // Mixed: some multi-clue, some direct
              score = 80 + multiClueWeight * 0.4 - alone * 25;
            } else {
              // Pure 1-clue giveaway: heavily penalize on medium/hard
              score = 60 - multiClueWeight * 0.65 - fCount * 12;
            }
          } else {
            // Non-forcing narrowing clue: GREAT when we have another open slot to pair with it!
            if (canStageSetupClue && reduction >= 0.25 && reduction <= 0.78) {
              score = 95 + multiClueWeight * 0.55 + reduction * 25;
            } else {
              score = reduction * 45;
            }
          }

          if (cand.kind === 'more_row' || cand.kind === 'more_col' || cand.kind === 'equal_row'
            || cand.kind === 'equal_col' || cand.kind === 'row_conn' || cand.kind === 'col_conn'
            || cand.kind === 'pair_same' || cand.kind === 'pair_diff') {
            score += difficulty === 'hard' ? 16 : 8;
          }

          if (score > bestScore) {
            bestScore = score;
            bestIdx = pi;
            bestFiltered = nextW;
            bestFilteredLen = nextLen;
            bestWasCombo = isCombo;
            if (isCombo && fCount <= 2 && sampled >= 20) break;
          }
        }

        if (bestIdx < 0 || !bestFiltered) { failed = true; break; }
        const chosen = pool[bestIdx]!;
        clues[speaker] = chosen;
        usedKeys.add(clueKey(chosen));
        worlds = bestFiltered;
        wLen = bestFilteredLen;
        if (bestWasCombo) comboSteps++;
      }

      if (failed) continue;

      // Fill any remaining unassigned cards with truthful unused clues
      for (let i = 0; i < n; i++) {
        if (clues[i] !== null) continue;
        let picked: ClueSpec | null = null;
        for (const cand of pool) {
          const k = clueKey(cand);
          if (!usedKeys.has(k)) {
            picked = cand;
            usedKeys.add(k);
            break;
          }
        }
        clues[i] = picked ?? { kind: 'neigh_count', a: i, b: 0, k: popcount(sol & neighborsMask(cols, rows, i)) };
      }

      const puzzle: CluesPuzzle = {
        cols,
        rows,
        difficulty,
        seed: actualSeed,
        solutionMask: sol,
        initialRevealed,
        clues: clues as ClueSpec[],
      };

      if (verifyNoGuess(puzzle)) {
        const minCombo = difficulty === 'hard' ? 4 : difficulty === 'medium' ? 2 : 0;
        if (comboSteps >= minCombo) return puzzle;
        if (comboSteps > bestFallbackCombo) {
          bestFallbackCombo = comboSteps;
          bestFallback = puzzle;
        }
      }
    }

    if (bestFallback) return bestFallback;

    // Ultra-safe deterministic fallback (pair chain from cell 0)
    const sol = 0b010110100101 & ((1 << n) - 1);
    const clues: ClueSpec[] = [];
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const same = ((sol >>> i) & 1) === ((sol >>> next) & 1);
      clues.push({ kind: same ? 'pair_same' : 'pair_diff', a: i, b: next, k: 0 });
    }
    return { cols, rows, difficulty, seed: actualSeed, solutionMask: sol, initialRevealed: [0], clues };
  }

  export function coordLabel(cols: number, idx: number): string {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    return `${String.fromCharCode(65 + c)}${r + 1}`;
  }

  export function formatClue(
    cols: number,
    clue: ClueSpec,
    tx: CluesMessages,
  ): string {
    const names = tx.names.split(',');
    const nameOf = (idx: number) => `${names[idx % names.length]!} (${coordLabel(cols, idx)})`;
    const colLetter = (c: number) => String.fromCharCode(65 + c);

    switch (clue.kind) {
      case 'neigh_count':
        return tx.clueNeighCount.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
      case 'row_count':
        return tx.clueRowCount.replace('{row}', String(clue.a + 1)).replace('{k}', String(clue.k));
      case 'col_count':
        return tx.clueColCount.replace('{col}', colLetter(clue.a)).replace('{k}', String(clue.k));
      case 'row_conn':
        return tx.clueRowConn.replace('{row}', String(clue.a + 1));
      case 'col_conn':
        return tx.clueColConn.replace('{col}', colLetter(clue.a));
      case 'more_row':
        return tx.clueMoreRow.replace('{a}', String(clue.a + 1)).replace('{b}', String(clue.b + 1));
      case 'more_col':
        return tx.clueMoreCol.replace('{a}', colLetter(clue.a)).replace('{b}', colLetter(clue.b));
      case 'equal_row':
        return tx.clueEqualRow.replace('{a}', String(clue.a + 1)).replace('{b}', String(clue.b + 1));
      case 'equal_col':
        return tx.clueEqualCol.replace('{a}', colLetter(clue.a)).replace('{b}', colLetter(clue.b));
      case 'pair_same':
        return tx.cluePairSame.replace('{a}', nameOf(clue.a)).replace('{b}', nameOf(clue.b));
      case 'pair_diff':
        return tx.cluePairDiff.replace('{a}', nameOf(clue.a)).replace('{b}', nameOf(clue.b));
      case 'corners_count':
        return tx.clueCornersCount.replace('{k}', String(clue.k));
      case 'total_count':
        return tx.clueTotalCount.replace('{k}', String(clue.k));
      case 'dir_above':
        return tx.clueDirAbove.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
      case 'dir_below':
        return tx.clueDirBelow.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
      case 'dir_left':
        return tx.clueDirLeft.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
      case 'dir_right':
        return tx.clueDirRight.replace('{name}', nameOf(clue.a)).replace('{k}', String(clue.k));
    }
  }
}
