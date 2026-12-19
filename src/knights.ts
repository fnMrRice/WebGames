// Knights & Knaves: classic truth-teller / liar logic puzzle.
// Exact 2^N enumeration guarantees every generated puzzle has a unique consistent solution.

namespace Knights {
  export type Difficulty = PuzzleCore.Difficulty;

  // 0 = undecided, 1 = Knight (truth), 2 = Knave (liar)
  export type RoleGuess = 0 | 1 | 2;

  export type StmtKind =
    | 'is_knight'
    | 'is_knave'
    | 'same_type'
    | 'diff_type'
    | 'both_knights'
    | 'both_knaves'
    | 'at_least_one_knight'
    | 'at_least_one_knave'
    | 'implies_knight'
    | 'exact_knights'
    | 'at_least_knights'
    | 'more_knights';

  export interface Statement {
    readonly speaker: number;
    readonly kind: StmtKind;
    readonly a: number;
    readonly b: number;
    readonly k: number;
  }

  export interface KnightsPuzzle {
    readonly count: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly solutionMask: number; // bit i = 1 => Knight, 0 => Knave
    readonly statements: readonly Statement[];
  }

  export interface ValidationResult {
    readonly solved: boolean;
    readonly assignedCount: number;
    readonly conflictCount: number;
    // 'pending' | 'ok' | 'bad' per speaker
    readonly statuses: readonly ('pending' | 'ok' | 'bad')[];
  }

  const CONFIG: Record<Difficulty, { count: number; preferComplex: boolean }> = {
    easy: { count: 4, preferComplex: false },
    medium: { count: 5, preferComplex: false },
    hard: { count: 6, preferComplex: true },
  };

  function popcount(x: number): number {
    let v = x;
    let c = 0;
    while (v) { v &= v - 1; c++; }
    return c;
  }

  export function evalStatementTruth(n: number, stmt: Statement, world: number): boolean {
    const bitA = ((world >>> stmt.a) & 1) === 1;
    const bitB = ((world >>> stmt.b) & 1) === 1;
    switch (stmt.kind) {
      case 'is_knight': return bitA;
      case 'is_knave': return !bitA;
      case 'same_type': return bitA === bitB;
      case 'diff_type': return bitA !== bitB;
      case 'both_knights': return bitA && bitB;
      case 'both_knaves': return !bitA && !bitB;
      case 'at_least_one_knight': return bitA || bitB;
      case 'at_least_one_knave': return !bitA || !bitB;
      case 'implies_knight': return !bitA || bitB;
      case 'exact_knights': return popcount(world) === stmt.k;
      case 'at_least_knights': return popcount(world) >= stmt.k;
      case 'more_knights': return popcount(world) * 2 > n;
    }
  }

  export function isSpeakerConsistent(n: number, stmt: Statement, world: number): boolean {
    const speakerIsKnight = ((world >>> stmt.speaker) & 1) === 1;
    const truth = evalStatementTruth(n, stmt, world);
    return speakerIsKnight === truth;
  }

  export function findSolutions(count: number, statements: readonly Statement[]): number[] {
    const total = 1 << count;
    const sols: number[] = [];
    for (let w = 0; w < total; w++) {
      let ok = true;
      for (let i = 0; i < statements.length; i++) {
        if (!isSpeakerConsistent(count, statements[i]!, w)) {
          ok = false;
          break;
        }
      }
      if (ok) sols.push(w);
    }
    return sols;
  }

  function candidateStatementsForSpeaker(
    n: number,
    speaker: number,
    sol: number,
    preferComplex: boolean,
  ): Statement[] {
    const out: Statement[] = [];
    const addIfValid = (kind: StmtKind, a: number, b: number, k: number) => {
      const s: Statement = { speaker, kind, a, b, k };
      if (isSpeakerConsistent(n, s, sol)) out.push(s);
    };

    for (let a = 0; a < n; a++) {
      if (a !== speaker) {
        if (!preferComplex) {
          addIfValid('is_knight', a, 0, 0);
          addIfValid('is_knave', a, 0, 0);
        }
      }
      for (let b = a + 1; b < n; b++) {
        addIfValid('same_type', a, b, 0);
        addIfValid('diff_type', a, b, 0);
        addIfValid('both_knights', a, b, 0);
        addIfValid('both_knaves', a, b, 0);
        addIfValid('at_least_one_knight', a, b, 0);
        addIfValid('at_least_one_knave', a, b, 0);
        addIfValid('implies_knight', a, b, 0);
        addIfValid('implies_knight', b, a, 0);
      }
    }

    for (let k = 1; k < n; k++) {
      addIfValid('exact_knights', 0, 0, k);
      addIfValid('at_least_knights', 0, 0, k);
    }
    addIfValid('more_knights', 0, 0, 0);

    return out;
  }

  export function generate(difficulty: Difficulty, seed?: string): KnightsPuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`knights:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const n = cfg.count;
    const total = 1 << n;

    for (let attempt = 0; attempt < 150; attempt++) {
      // Pick balanced solution (at least 1 Knight and 1 Knave)
      let sol = 0;
      for (let g = 0; g < 20; g++) {
        const m = Math.floor(rng() * total);
        const pc = popcount(m);
        if (pc >= 1 && pc <= n - 1) { sol = m; break; }
      }
      if (sol === 0) sol = 1;

      const statements: Statement[] = [];
      let surviving: number[] = Array.from({ length: total }, (_, w) => w);
      const speakerOrder = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);

      for (const sp of speakerOrder) {
        const cands = PuzzleCore.shuffle(
          candidateStatementsForSpeaker(n, sp, sol, cfg.preferComplex),
          rng,
        );
        let bestStmt: Statement | null = null;
        let bestNext: number[] = surviving;
        let bestScore = -1e9;

        const scan = Math.min(cands.length, 45);
        for (let i = 0; i < scan; i++) {
          const st = cands[i]!;
          const next = surviving.filter(w => isSpeakerConsistent(n, st, w));
          if (next.length === 0) continue;
          const cut = surviving.length - next.length;
          // Prefer informative statements that narrow worlds without collapsing on the very first speaker
          let score = cut * 10;
          if (statements.length < n - 2 && next.length === 1) score -= 50;
          if (st.kind === 'implies_knight' || st.kind === 'same_type' || st.kind === 'diff_type') score += 6;
          if (score > bestScore) {
            bestScore = score;
            bestStmt = st;
            bestNext = next;
          }
        }
        if (bestStmt) {
          statements.push(bestStmt);
          surviving = bestNext;
        }
      }

      if (statements.length === n && surviving.length === 1 && surviving[0] === sol) {
        statements.sort((a, b) => a.speaker - b.speaker);
        const verify = findSolutions(n, statements);
        if (verify.length === 1 && verify[0] === sol) {
          return { count: n, difficulty, seed: actualSeed, solutionMask: sol, statements };
        }
      }
    }

    // If speaker 0 were a Knave, everyone else would be a Knight, so
    // "at least one" would still be true. "Exactly one" allowed both cases.
    const sol = 1; // only speaker 0 is Knight
    const statements: Statement[] = [
      { speaker: 0, kind: 'at_least_knights', a: 0, b: 0, k: 1 },
    ];
    for (let i = 1; i < n; i++) {
      statements.push({ speaker: i, kind: 'is_knave', a: 0, b: 0, k: 0 });
    }
    return { count: n, difficulty, seed: actualSeed, solutionMask: sol, statements };
  }

  export function validate(puzzle: KnightsPuzzle, guesses: readonly RoleGuess[]): ValidationResult {
    const n = puzzle.count;
    const assignedCount = guesses.filter(g => g !== 0).length;
    const statuses: ('pending' | 'ok' | 'bad')[] = new Array(n).fill('pending');

    if (assignedCount === n) {
      let world = 0;
      for (let i = 0; i < n; i++) {
        if (guesses[i] === 1) world |= 1 << i;
      }
      let conflicts = 0;
      for (let i = 0; i < n; i++) {
        const ok = isSpeakerConsistent(n, puzzle.statements[i]!, world);
        statuses[i] = ok ? 'ok' : 'bad';
        if (!ok) conflicts++;
      }
      return { solved: conflicts === 0, assignedCount, conflictCount: conflicts, statuses };
    }

    // Partial validation: check if every world compatible with current guesses violates a statement
    const total = 1 << n;
    let conflicts = 0;
    for (let i = 0; i < n; i++) {
      const stmt = puzzle.statements[i]!;
      let canBeOk = false;
      let canBeBad = false;
      for (let w = 0; w < total; w++) {
        let match = true;
        for (let j = 0; j < n; j++) {
          if (guesses[j] === 1 && ((w >>> j) & 1) === 0) { match = false; break; }
          if (guesses[j] === 2 && ((w >>> j) & 1) === 1) { match = false; break; }
        }
        if (!match) continue;
        if (isSpeakerConsistent(n, stmt, w)) canBeOk = true;
        else canBeBad = true;
        if (canBeOk && canBeBad) break;
      }
      if (!canBeOk) {
        statuses[i] = 'bad';
        conflicts++;
      } else if (!canBeBad) {
        statuses[i] = 'ok';
      }
    }

    return { solved: false, assignedCount, conflictCount: conflicts, statuses };
  }

  export interface Hint {
    index: number;
    role: 1 | 2;
    initial: number;
    correcting: boolean;
    steps: { statement: Statement; knightLies: number; knaveTruth: number; remaining: number }[];
  }

  export function getHint(puzzle: KnightsPuzzle, guesses: readonly RoleGuess[]): Hint | null {
    const { count, statements } = puzzle;
    const solutions = findSolutions(count, statements);
    if (!solutions.length) return null;
    const roleOf = (world: number, i: number) => (world & (1 << i)) ? 1 : 2;
    const forced = Array.from({ length: count }, (_, i) => {
      const role = roleOf(solutions[0]!, i);
      return solutions.every(w => roleOf(w, i) === role) ? role : 0;
    });
    const correcting = forced.some((role, i) => role && guesses[i] && guesses[i] !== role);
    const worlds = Array.from({ length: 1 << count }, (_, w) => w).filter(w =>
      correcting || guesses.every((g, i) => !g || !forced[i] || roleOf(w, i) === g),
    );
    let best: Hint | null = null;
    for (let index = 0; index < count; index++) {
      const role = forced[index];
      if (!role || guesses[index] === role || (correcting && !guesses[index])) continue;
      const contrary = worlds.filter(w => roleOf(w, index) !== role);
      const proof = PuzzleCore.traceContradiction(contrary, statements, (s, w) => isSpeakerConsistent(count, s, w));
      if (best && best.steps.length <= proof.length) continue;
      const steps = proof.map(({ rule: statement, eliminated, remaining }) => {
        const knightLies = eliminated.filter(w => roleOf(w, statement.speaker) === 1).length;
        return { statement, knightLies, knaveTruth: eliminated.length - knightLies, remaining };
      });
      best = { index, role, initial: contrary.length, correcting, steps };
    }
    return best;
  }

  export function formatHint(hint: Hint, tx: KnightsMessages): string {
    const names = tx.names.split(',');
    const name = names[hint.index]!;
    const lines = [
      hint.correcting ? tx.hintRecheck : tx.hintRule,
      tx.hintAssume.replace('{name}', name).replace('{role}', hint.role === 1 ? tx.knave : tx.knight)
        .replace('{n}', String(hint.initial)),
    ];
    for (const { statement, knightLies, knaveTruth, remaining } of hint.steps) {
      const reasons = [];
      if (knightLies) reasons.push(tx.hintKnightLies.replace('{n}', String(knightLies)));
      if (knaveTruth) reasons.push(tx.hintKnaveTruth.replace('{n}', String(knaveTruth)));
      lines.push(`${names[statement.speaker]} · ${formatStatement(statement, tx)}`);
      lines.push(`${reasons.join(' + ')} → ${tx.hintLeft.replace('{n}', String(remaining))}`);
    }
    lines.push(tx.hintMsg.replace('{name}', name).replace('{role}', hint.role === 1 ? tx.knight : tx.knave));
    return lines.join('\n');
  }

  export function formatStatement(stmt: Statement, tx: KnightsMessages): string {
    const names = tx.names.split(',');
    const na = names[stmt.a % names.length]!;
    const nb = names[stmt.b % names.length]!;
    const map: Record<StmtKind, string> = {
      is_knight: tx.stmtIsKnight,
      is_knave: tx.stmtIsKnave,
      same_type: tx.stmtSameType,
      diff_type: tx.stmtDiffType,
      both_knights: tx.stmtBothKnights,
      both_knaves: tx.stmtBothKnaves,
      at_least_one_knight: tx.stmtAtLeastOneKnight,
      at_least_one_knave: tx.stmtAtLeastOneKnave,
      implies_knight: tx.stmtImpliesKnight,
      exact_knights: tx.stmtExactKnights,
      at_least_knights: tx.stmtAtLeastKnights,
      more_knights: tx.stmtMoreKnights,
    };
    return map[stmt.kind]
      .replace('{a}', na)
      .replace('{b}', nb)
      .replace('{k}', String(stmt.k));
  }
}
