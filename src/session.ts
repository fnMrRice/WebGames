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
function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null;
}
function validStep(data: unknown, clues: Grid): data is Step {
  return isObject(data) && typeof data.selected === 'number' &&
    Number.isInteger(data.selected) && data.selected >= 0 && data.selected < 81 &&
    Array.isArray(data.values) && data.values.length === 81 &&
    data.values.every((n: unknown, i) => typeof n === 'number' && Number.isInteger(n) &&
      n >= 0 && n <= 9 && (!clues[i] || clues[i] === n)) &&
    Array.isArray(data.notes) && data.notes.length === 81 && data.notes.every((n: unknown) =>
      typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 1022 && n % 2 === 0);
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
    if (!validStep(data.step, session.clues) || !Array.isArray(data.history) ||
        !data.history.every((x: unknown) => validStep(x, session.clues))) return;
    session.step = data.step;
    session.history = data.history;
    session.elapsed = typeof data.elapsed === 'number' && Number.isFinite(data.elapsed) ? Math.max(0, data.elapsed) : 0;
    session.started = data.started === true;
    session.pencil = data.pencil === true;
    return session;
  }

  toJSON() {
    const { step, history, elapsed, started, pencil } = this;
    return { id: this.entry[0], regions: this.entry[4], seed: this.seed, step, history, elapsed, started, pencil };
  }

  get won() { return this.solution.every((n, i) => n === this.step.values[i]); }

  reset(): Session {
    return new Session(this.entry, this.seed);
  }

  private remember() {
    const { selected, values, notes } = this.step;
    this.history.push({ selected, values: values.slice(), notes: notes.slice() });
    this.started = true;
  }

  autoNotes(): boolean {
    const { values, notes } = this.step;
    const computed = values.map((_, i) => this.rules.candidateMask(values, i));
    if (computed.every((mask, i) => mask === notes[i])) return false;
    this.remember();
    this.step.notes = computed;
    return true;
  }

  input(n: Cell, applyHint = false): boolean {
    const { selected: i, values, notes } = this.step;
    if (this.clues[i] || this.won) return false;
    const draft = !applyHint && this.pencil && n !== 0;
    if (draft ? !!values[i] : n === values[i] && !notes[i]) return false;
    this.remember();
    if (draft) {
      notes[i]! ^= 1 << n;
    } else {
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
}
