// Cryptarithm (Alphametic): WORD1 + WORD2 = RESULT with unique digit mapping 0..9.
// Uses right-to-left column-carry backtracking to guarantee unique solutions.

namespace Cryptarithm {
  export type Difficulty = PuzzleCore.Difficulty;

  export interface CryptarithmPuzzle {
    readonly word1: string;
    readonly word2: string;
    readonly result: string;
    readonly letters: readonly string[]; // sorted unique letters
    readonly leading: readonly string[]; // letters that cannot be 0
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly solution: Record<string, number>;
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly assignedCount: number;
    readonly totalLetters: number;
    readonly conflictCount: number;
    readonly leadZeroLetters: readonly string[];
    readonly dupLetters: readonly string[];
    readonly sumMismatch: boolean;
  }

  const LETTER_POOL = 'ABCDEFGHJKLMNPQRSTWXYZ';

  export function countSolutions(
    word1: string,
    word2: string,
    result: string,
    limit = 2,
  ): { count: number; sample: Record<string, number> | null } {
    return solve(word1, word2, result, limit);
  }

  interface Column {
    carries: Set<number>;
    digits: Map<string, Set<number>>;
  }

  function solve(
    word1: string,
    word2: string,
    result: string,
    limit: number,
    fixed?: Record<string, number>,
    columns?: Column[],
  ): { count: number; sample: Record<string, number> | null } {
    const uniqueSet = new Set<string>();
    for (const ch of word1 + word2 + result) uniqueSet.add(ch);
    const letters = Array.from(uniqueSet);
    if (letters.length > 10) return { count: 0, sample: null };

    const letterIdx = new Map<string, number>();
    letters.forEach((ch, i) => letterIdx.set(ch, i));

    const leading = new Uint8Array(letters.length);
    leading[letterIdx.get(word1[0]!)!] = 1;
    leading[letterIdx.get(word2[0]!)!] = 1;
    leading[letterIdx.get(result[0]!)!] = 1;

    const maxLen = Math.max(word1.length, word2.length, result.length);
    const colA = new Int8Array(maxLen).fill(-1);
    const colB = new Int8Array(maxLen).fill(-1);
    const colR = new Int8Array(maxLen).fill(-1);
    for (let i = 0; i < word1.length; i++) colA[i] = letterIdx.get(word1[word1.length - 1 - i]!)!;
    for (let i = 0; i < word2.length; i++) colB[i] = letterIdx.get(word2[word2.length - 1 - i]!)!;
    for (let i = 0; i < result.length; i++) colR[i] = letterIdx.get(result[result.length - 1 - i]!)!;

    const assign = new Int8Array(letters.length).fill(-1);
    const used = new Uint8Array(10);
    if (fixed) {
      for (const [i, letter] of letters.entries()) {
        const digit = fixed[letter];
        if (digit === undefined) continue;
        if (!Number.isInteger(digit) || digit < 0 || digit > 9 || used[digit] || (digit === 0 && leading[i])) {
          return { count: 0, sample: null };
        }
        assign[i] = digit;
        used[digit] = 1;
      }
    }
    let count = 0;
    let sample: Record<string, number> | null = null;

    function solveCol(col: number, carry: number): void {
      if (count >= limit) return;
      // Record all valid prefixes, including those later ruled out by higher columns.
      if (columns && col > 0 && (col < maxLen || carry === 0)) {
        const step = columns[col - 1]!;
        step.carries.add(carry);
        for (let i = 0; i < letters.length; i++) {
          const digit = assign[i]!;
          if (digit >= 0) step.digits.get(letters[i]!)!.add(digit);
        }
      }
      if (col === maxLen) {
        if (carry === 0) {
          count++;
          if (!sample) {
            const map: Record<string, number> = {};
            for (let i = 0; i < letters.length; i++) map[letters[i]!] = assign[i]!;
            sample = map;
          }
        }
        return;
      }

      const ia = colA[col]!;
      const ib = colB[col]!;
      const ir = colR[col]!;

      function tryA(): void {
        if (ia < 0) { tryB(0); return; }
        if (assign[ia] !== -1) { tryB(assign[ia]!); return; }
        const start = leading[ia] ? 1 : 0;
        for (let d = start; d <= 9; d++) {
          if (used[d]) continue;
          assign[ia] = d;
          used[d] = 1;
          tryB(d);
          used[d] = 0;
          assign[ia] = -1;
          if (count >= limit) return;
        }
      }

      function tryB(da: number): void {
        if (ib < 0) { tryR(da, 0); return; }
        if (assign[ib] !== -1) { tryR(da, assign[ib]!); return; }
        const start = leading[ib] ? 1 : 0;
        for (let d = start; d <= 9; d++) {
          if (used[d]) continue;
          assign[ib] = d;
          used[d] = 1;
          tryR(da, d);
          used[d] = 0;
          assign[ib] = -1;
          if (count >= limit) return;
        }
      }

      function tryR(da: number, db: number): void {
        const sum = da + db + carry;
        const dr = sum % 10;
        const nextCarry = sum >= 10 ? 1 : 0;
        if (ir < 0) {
          if (dr === 0) solveCol(col + 1, nextCarry);
          return;
        }
        if (assign[ir] !== -1) {
          if (assign[ir] === dr) solveCol(col + 1, nextCarry);
          return;
        }
        if (dr === 0 && leading[ir]) return;
        if (used[dr]) return;
        assign[ir] = dr;
        used[dr] = 1;
        solveCol(col + 1, nextCarry);
        used[dr] = 0;
        assign[ir] = -1;
      }

      tryA();
    }

    solveCol(0, 0);
    return { count, sample };
  }

  function makePuzzle(
    word1: string,
    word2: string,
    result: string,
    difficulty: Difficulty,
    seed: string,
    solution: Record<string, number>,
  ): CryptarithmPuzzle {
    const letters = Array.from(new Set((word1 + word2 + result).split(''))).sort();
    const leading = Array.from(new Set([word1[0]!, word2[0]!, result[0]!]));
    return { word1, word2, result, letters, leading, difficulty, seed, solution };
  }

  export function generate(difficulty: Difficulty, seed?: string): CryptarithmPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();

    // Easter egg classic seeds on hard
    if (difficulty === 'hard' && (actualSeed === 'MONEY' || actualSeed === 'CLASSIC')) {
      const res = countSolutions('SEND', 'MORE', 'MONEY', 2);
      if (res.count === 1 && res.sample) {
        return makePuzzle('SEND', 'MORE', 'MONEY', difficulty, actualSeed, res.sample);
      }
    }

    const rng = PuzzleCore.createRng(`cryptarithm:${difficulty}:${actualSeed}`);

    // Curated classic bank for hard variety (shuffled by seed) + procedural generator for all difficulties
    const classics: readonly (readonly [string, string, string])[] = [
      ['SEND', 'MORE', 'MONEY'],
      ['BASE', 'BALL', 'GAMES'],
      ['EAT', 'THAT', 'APPLE'],
      ['CROSS', 'ROADS', 'DANGER'],
    ];

    if (difficulty === 'hard' && rng() < 0.25) {
      const pick = classics[Math.floor(rng() * classics.length)]!;
      const res = countSolutions(pick[0], pick[1], pick[2], 2);
      if (res.count === 1 && res.sample) {
        return makePuzzle(pick[0], pick[1], pick[2], difficulty, actualSeed, res.sample);
      }
    }

    const cfg = difficulty === 'easy'
      ? { len1: 3, len2: 3, minLetters: 4, maxLetters: 6 }
      : difficulty === 'medium'
        ? { len1: 4, len2: 4, minLetters: 6, maxLetters: 7 }
        : { len1: 4, len2: 4, minLetters: 7, maxLetters: 8 };

    for (let attempt = 0; attempt < 900; attempt++) {
      // Pick distinct digit-to-letter mapping
      const chosenLetters = PuzzleCore.shuffle(LETTER_POOL.split(''), rng).slice(0, cfg.maxLetters);
      const chosenDigits = PuzzleCore.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], rng).slice(0, cfg.maxLetters);
      const digitToLetter = new Map<number, string>();
      for (let i = 0; i < cfg.maxLetters; i++) {
        digitToLetter.set(chosenDigits[i]!, chosenLetters[i]!);
      }

      // Generate two numbers whose digits come from chosenDigits
      const nonZero = chosenDigits.filter(d => d !== 0);
      if (nonZero.length < 2) continue;

      let n1 = 0;
      let n2 = 0;
      for (let k = 0; k < cfg.len1; k++) {
        const pool = k === 0 ? nonZero : chosenDigits;
        n1 = n1 * 10 + pool[Math.floor(rng() * pool.length)]!;
      }
      for (let k = 0; k < cfg.len2; k++) {
        const pool = k === 0 ? nonZero : chosenDigits;
        n2 = n2 * 10 + pool[Math.floor(rng() * pool.length)]!;
      }

      const sum = n1 + n2;
      const s1 = String(n1);
      const s2 = String(n2);
      const sr = String(sum);

      // Every digit of sum must be in digitToLetter
      let allMapped = true;
      for (let i = 0; i < sr.length; i++) {
        if (!digitToLetter.has(Number(sr[i]))) { allMapped = false; break; }
      }
      if (!allMapped) continue;

      const w1 = s1.split('').map(d => digitToLetter.get(Number(d))!).join('');
      const w2 = s2.split('').map(d => digitToLetter.get(Number(d))!).join('');
      const wr = sr.split('').map(d => digitToLetter.get(Number(d))!).join('');

      const distinct = new Set((w1 + w2 + wr).split('')).size;
      if (distinct < cfg.minLetters || distinct > cfg.maxLetters) continue;

      const res = countSolutions(w1, w2, wr, 2);
      if (res.count === 1 && res.sample) {
        return makePuzzle(w1, w2, wr, difficulty, actualSeed, res.sample);
      }
    }

    // Guaranteed unique classic fallback
    const fb = countSolutions('SEND', 'MORE', 'MONEY', 2);
    return makePuzzle('SEND', 'MORE', 'MONEY', difficulty, actualSeed, fb.sample!);
  }

  export function validate(
    puzzle: CryptarithmPuzzle,
    mapping: Record<string, number>,
  ): ValidationResult {
    const leadSet = new Set(puzzle.leading);
    const leadZeroLetters: string[] = [];
    const digitBuckets = new Map<number, string[]>();
    let assignedCount = 0;

    for (const ch of puzzle.letters) {
      const d = mapping[ch];
      if (typeof d === 'number' && d >= 0 && d <= 9) {
        assignedCount++;
        if (d === 0 && leadSet.has(ch)) leadZeroLetters.push(ch);
        const arr = digitBuckets.get(d) ?? [];
        arr.push(ch);
        digitBuckets.set(d, arr);
      }
    }

    const dupSet = new Set<string>();
    for (const arr of digitBuckets.values()) {
      if (arr.length > 1) {
        for (const ch of arr) dupSet.add(ch);
      }
    }

    let sumMismatch = false;
    if (assignedCount === puzzle.letters.length && leadZeroLetters.length === 0 && dupSet.size === 0) {
      const evalWord = (w: string) => Number(w.split('').map(ch => String(mapping[ch])).join(''));
      if (evalWord(puzzle.word1) + evalWord(puzzle.word2) !== evalWord(puzzle.result)) {
        sumMismatch = true;
      }
    }

    const conflictCount = leadZeroLetters.length + dupSet.size + (sumMismatch ? 1 : 0);
    const solved = assignedCount === puzzle.letters.length && conflictCount === 0;
    return {
      solved,
      assignedCount,
      totalLetters: puzzle.letters.length,
      conflictCount,
      leadZeroLetters,
      dupLetters: Array.from(dupSet),
      sumMismatch,
    };
  }

  export interface Hint {
    letter: string;
    digit: number;
    correcting: boolean;
    steps: { equation: string; carries: number[]; candidates: number[] }[];
  }

  export function getHint(puzzle: CryptarithmPuzzle, mapping: Record<string, number>): Hint | null {
    const { word1, word2, result, letters } = puzzle;
    const { count, sample } = countSolutions(word1, word2, result);
    if (count !== 1 || !sample) return null;
    const errors = letters.filter(ch => mapping[ch] !== undefined && mapping[ch] !== sample[ch]);
    const correcting = errors.length > 0;
    const targets = correcting ? errors : letters.filter(ch => mapping[ch] === undefined);
    if (!targets.length) return null;
    const leading = result[0]!;
    if (result.length > Math.max(word1.length, word2.length) && targets.includes(leading)) {
      return { letter: leading, digit: 1, correcting, steps: [] };
    }

    const fixed = correcting ? {} : mapping;
    const columns: Column[] = Array.from({ length: result.length }, () => ({
      carries: new Set<number>(),
      digits: new Map(letters.map(ch => [ch, new Set<number>()])),
    }));
    solve(word1, word2, result, Infinity, fixed, columns);
    // Prefer the first deduction possible without looking at any higher column.
    for (const [last, column] of columns.entries()) {
      const letter = targets.find(ch => column.digits.get(ch)!.size === 1);
      if (!letter) continue;
      const steps = columns.slice(0, last + 1).map(({ carries, digits }, col) => {
        const term = (word: string) => {
          const ch = word.at(-col - 1);
          return ch ? fixed[ch] ?? ch : 0;
        };
        const addends = `${term(word1)} + ${term(word2)}${col ? ` + c${col}` : ''}`;
        const sum = `${term(result)}${col + 1 < result.length ? ` + 10×c${col + 1}` : ''}`;
        return {
          equation: `${addends} = ${sum}`,
          carries: col + 1 < result.length ? Array.from(carries).sort() : [],
          candidates: Array.from(digits.get(letter)!).sort(),
        };
      });
      return { letter, digit: steps[last]!.candidates[0]!, correcting, steps };
    }
    return null;
  }

  export function hintPages(hint: Hint, tx: CryptarithmMessages): string[] {
    const { letter, digit, steps } = hint;
    const intro = steps.length ? tx.hintColumns : tx.hintLeading.replace('{letter}', letter);
    const pages = [hint.correcting ? tx.hintRecheck + '\n' + intro : intro];
    for (const [i, step] of steps.entries()) {
      const carry = step.carries.length ? ` · c${i + 1} ∈ [${step.carries.join(', ')}]` : '';
      let line = step.equation + carry;
      if (step.candidates.length) {
        const previous = steps[i - 1]?.candidates;
        const before = previous && previous.length > step.candidates.length ? `[${previous.join(', ')}] → ` : '';
        line += `\n${letter} ∈ ${before}[${step.candidates.join(', ')}]`;
      }
      pages.push(line);
    }
    // The last column is the first to leave a single digit. Reveal both together.
    pages[pages.length - 1] += '\n' + tx.hintMsg.replace('{letter}', letter).replace('{digit}', String(digit));
    return steps.length > 1 ? pages : [pages.join('\n')];
  }

  export function formatHint(hint: Hint, tx: CryptarithmMessages): string {
    return hintPages(hint, tx).join('\n');
  }
}
