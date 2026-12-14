type Entry = typeof bank[number] | JigsawEntry;
type Variant = 'sudoku' | 'jigsaw';
function puzzleBank(variant: Variant): readonly Entry[] {
  return variant === 'jigsaw' ? jigsawBank : bank;
}
function variantOf(entry: Entry): Variant {
  return entry.length === 5 ? 'jigsaw' : 'sudoku';
}
interface Step {
  values: Cell[];
  notes: number[];
  selected: number;
  // Only verified eliminations, never inferred from the player's partial notes.
  excluded?: readonly number[];
  colors?: number[];
}

function difficultyOf(entry: Entry): Level {
  if (entry.length === 5) return entry[3] ? 2 : entry[2] ? 1 : 0;
  return entry[1] >= 4 || entry[2] >= 800 ? 2 : entry[1] >= 1.5 || entry[2] >= 300 ? 1 : 0;
}

// Numbered seeds address a bank row. Other strings use FNV-1a over UTF-8.
// Neither the active difficulty nor the previous game participates in the lookup.
function seededEntry(seed: string, variant: Variant): Entry {
  const entries = puzzleBank(variant);
  const numbered = (variant === 'jigsaw' ? /^J-(\d+)$/i : /^S-(\d+)$/i).exec(seed);
  const entry = numbered && entries[Number(numbered[1]) - 1];
  if (entry) return entry;
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(seed)) {
    hash = Math.imul(hash ^ byte, 16777619);
  }
  return entries[(hash >>> 0) % entries.length]!;
}
function validMasks(data: unknown): data is number[] {
  return Array.isArray(data) && data.length === 81 && data.every((n: unknown) =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1022 && n % 2 === 0);
}
const CELL_COLOR_COUNT = 6;
function validColors(data: unknown): data is number[] {
  return Array.isArray(data) && data.length === 81 && data.every((n: unknown) =>
    typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= CELL_COLOR_COUNT);
}
function validStep(data: unknown, clues: Grid, solution: readonly Digit[]): data is Step {
  return isObject(data) && typeof data.selected === 'number' &&
    Number.isInteger(data.selected) && data.selected >= 0 && data.selected < 81 &&
    Array.isArray(data.values) && data.values.length === 81 &&
    data.values.every((n: unknown, i) => typeof n === 'number' && Number.isInteger(n) &&
      n >= 0 && n <= 9 && (!clues[i] || clues[i] === n)) &&
    validMasks(data.notes) && (data.excluded === undefined || (validMasks(data.excluded) &&
      data.excluded.every((mask,i) => !(mask & (1 << solution[i]!))))) &&
    (data.colors === undefined || validColors(data.colors));
}

class Session {
  readonly entry: Entry;
  readonly rules: typeof Sudoku;
  readonly seed: string;
  readonly clues: Grid;
  readonly solution: Digit[];
  step: Step;
  history: Step[] = [];
  elapsed = 0;
  started = false;
  pencil = false;
  // These belong to the attempt, outside the undo history.
  assisted = false;
  recorded = false;

  constructor(entry: Entry, seed?: string) {
    this.entry = entry;
    const variant = variantOf(entry);
    this.rules = entry.length === 5 ? createSudoku(entry[4]) : Sudoku;
    const prefix = variant === 'jigsaw' ? 'J-' : 'S-';
    this.seed = seed ?? prefix + String(puzzleBank(variant).indexOf(entry) + 1).padStart(3, '0');
    this.clues = Array.from(entry[0], n => Number(n) as Cell);
    const result = this.rules.search(this.clues);
    if (result.count !== 1 || !result.solution) throw new Error('Invalid puzzle');
    this.solution = result.solution;
    this.step = {
      values: this.clues.slice(), notes: Array<number>(81).fill(0),
      selected: [30, 31, 32, 40, 41, 49, 50].find(i => !this.clues[i]) ?? this.clues.indexOf(0)
    };
  }

  static fresh(level: Level, current?: Entry, variant: Variant = current ? variantOf(current) : 'sudoku') {
    const choices = puzzleBank(variant).filter(e => difficultyOf(e) === level && e !== current);
    return new Session(choices[Math.floor(Math.random() * choices.length)]!);
  }

  static fromSeed(raw: string, variant: Variant = 'sudoku'): Session | undefined {
    const seed = raw.trim().normalize('NFC');
    if (!seed) return undefined;
    return new Session(seededEntry(seed, variant), seed);
  }

  static restore(data: unknown, variant: Variant = 'sudoku') {
    if (!isObject(data)) return;
    const entry = puzzleBank(variant).find(e => e[0] === data.id && e[4] === data.regions);
    if (!entry) return;
    const seeded = typeof data.seed === 'string' ? Session.fromSeed(data.seed, variant) : undefined;
    const session = seeded?.entry === entry ? seeded : new Session(entry);
    if (!validStep(data.step, session.clues, session.solution) || !Array.isArray(data.history) ||
        !data.history.every((x: unknown) => validStep(x, session.clues, session.solution))) return;
    session.step = data.step;
    session.history = data.history;
    session.elapsed = typeof data.elapsed === 'number' && Number.isFinite(data.elapsed) ? Math.max(0, data.elapsed) : 0;
    session.started = data.started === true;
    session.pencil = data.pencil === true;
    session.assisted = data.assisted === true || (data.assisted === undefined &&
      [session.step, ...session.history].some(step => step.excluded?.some(Boolean)));
    session.recorded = data.recorded === true || session.won;
    return session;
  }

  toJSON() {
    const { step, history, elapsed, started, pencil, assisted, recorded } = this;
    return { id: this.entry[0], regions: this.entry[4], seed: this.seed, step, history, elapsed, started, pencil, assisted, recorded };
  }

  get won() { return this.solution.every((n, i) => n === this.step.values[i]); }

  reset(): Session {
    return new Session(this.entry, this.seed);
  }

  private remember() {
    const { values, notes, colors } = this.step;
    this.history.push({
      ...this.step,
      values: values.slice(),
      notes: notes.slice(),
      ...(colors ? { colors: colors.slice() } : {})
    });
    this.started = true;
  }

  colorAt(i: number): number {
    return this.step.colors?.[i] ?? 0;
  }

  hasColors(): boolean {
    return !!this.step.colors?.some(Boolean);
  }

  setColor(color: number, i = this.step.selected): boolean {
    if (this.won || !Number.isInteger(color) || color < 0 || color > CELL_COLOR_COUNT) return false;
    const current = this.colorAt(i);
    if (current === color) return false;
    this.remember();
    const colors = this.step.colors ? this.step.colors.slice() : Array<number>(81).fill(0);
    colors[i] = color;
    if (colors.some(Boolean)) this.step.colors = colors;
    else delete this.step.colors;
    return true;
  }

  clearColors(): boolean {
    if (this.won || !this.hasColors()) return false;
    this.remember();
    delete this.step.colors;
    return true;
  }

  candidateMask(i: number) {
    return this.rules.candidateMask(this.step.values, i) & ~(this.step.excluded?.[i] ?? 0);
  }

  hints(alternatives = true): Deduction[] {
    const { values, selected } = this.step;
    const masks = values.map((_,i) => this.candidateMask(i));
    const possible = masks.map(mask => this.rules.bits[mask]!);
    const basic = this.rules.placements(values, this.solution, selected, possible);
    if (basic[0]?.type === 'error' || (!alternatives && basic.length)) return basic;
    const hints = [...basic, ...findEliminations(this.rules, masks)];
    if (hints.length) return hints;
    const trial = this.rules.trialHint(values, this.solution, selected, possible);
    return trial ? [trial] : [];
  }

  requestHints() {
    const choices = this.hints();
    if (choices.length) this.started = this.assisted = true;
    return choices;
  }

  nextHint(): Deduction | null {
    return this.hints(false)[0] ?? null;
  }

  applyElimination(pattern: Elimination) {
    const changes = new Map<number, number>();
    for (const {i,n} of pattern.removals) {
      if (this.solution[i] === n || !(this.candidateMask(i) & (1 << n))) return false;
      changes.set(i, (changes.get(i) ?? 0) | (1 << n));
    }
    if (!changes.size) return false;
    this.remember();
    const excluded = this.step.excluded?.slice() ?? Array<number>(81).fill(0);
    for (const [i,mask] of changes) {
      excluded[i]! |= mask;
      this.step.notes[i] = (this.step.notes[i] || this.candidateMask(i)) & ~mask;
    }
    this.assisted = true;
    this.step.excluded = excluded;
    return true;
  }

  autoNotes(countsAsAssist = true): boolean {
    const { values, notes } = this.step;
    const computed = values.map((_, i) => this.candidateMask(i));
    if (computed.every((mask, i) => mask === notes[i])) return false;
    this.remember();
    if (countsAsAssist) this.assisted = true;
    this.step.notes = computed;
    return true;
  }

  input(n: Cell, applyHint = false, forceValue = false): boolean {
    const { selected: i, values, notes } = this.step;
    if (this.clues[i] || this.won) return false;
    const draft = !applyHint && !forceValue && this.pencil && n !== 0;
    if (draft ? !!values[i] : n === values[i] && !notes[i]) return false;
    this.remember();
    if (applyHint) this.assisted = true;
    if (draft) {
      notes[i]! ^= 1 << n;
    } else {
      if (values[i] && values[i] === this.solution[i]) delete this.step.excluded;
      values[i] = n;
      notes[i] = 0;
      if (n === this.solution[i]) {
        for (const j of this.rules.peers[i]!) notes[j]! &= ~(1 << n);
      }
    }
    return true;
  }

  undo() {
    const previous = this.history.pop();
    if (previous) this.step = previous;
  }

  advanceToMidgame(progress = 0.5, fillNotes = false): boolean {
    const blanks: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (!this.step.values[i]) blanks.push(i);
    }
    if (blanks.length <= 1) return false;
    const clamped = Math.max(0.05, Math.min(0.95, progress));
    const count = Math.max(1, Math.min(blanks.length - 1, Math.round(blanks.length * clamped)));
    let hash = 2166136261;
    for (const byte of new TextEncoder().encode(this.seed)) {
      hash = Math.imul(hash ^ byte, 16777619);
    }
    let state = (hash >>> 0) || 1;
    const nextRand = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 0x100000000;
    };
    for (let k = blanks.length - 1; k > 0; k--) {
      const j = Math.floor(nextRand() * (k + 1));
      [blanks[k], blanks[j]] = [blanks[j]!, blanks[k]!];
    }
    for (let k = 0; k < count; k++) {
      const idx = blanks[k]!;
      this.step.values[idx] = this.solution[idx]!;
      this.step.notes[idx] = 0;
    }
    const remaining = blanks[count];
    if (remaining !== undefined) this.step.selected = remaining;
    if (fillNotes) {
      for (let i = 0; i < 81; i++) {
        this.step.notes[i] = this.step.values[i] ? 0 : this.candidateMask(i);
      }
    }
    this.history = [];
    this.started = true;
    return true;
  }
}
