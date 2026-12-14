type Entry = typeof bank[number];
interface Step {
  values: Cell[];
  notes: number[];
  selected: number;
}

function difficultyOf(entry: Entry): Level {
  return entry[1] >= 4 || entry[2] >= 800 ? 2 : entry[1] >= 1.5 || entry[2] >= 300 ? 1 : 0;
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
  readonly clues: Grid;
  readonly solution: Digit[];
  step: Step;
  history: Step[] = [];
  elapsed = 0;
  started = false;
  pencil = false;

  constructor(entry: Entry) {
    this.entry = entry;
    this.clues = Array.from(entry[0], n => Number(n) as Cell);
    const result = Sudoku.search(this.clues);
    if (result.count !== 1 || !result.solution) throw new Error('Invalid puzzle');
    this.solution = result.solution;
    this.step = {
      values: this.clues.slice(), notes: Array<number>(81).fill(0),
      selected: [30, 31, 32, 40, 41, 49, 50].find(i => !this.clues[i]) ?? this.clues.indexOf(0)
    };
  }

  static fresh(level: Level, current?: Entry) {
    const choices = bank.filter(e => difficultyOf(e) === level && e !== current);
    return new Session(choices[Math.floor(Math.random() * choices.length)]!);
  }

  static restore(data: unknown) {
    if (!isObject(data)) return;
    const entry = bank.find(e => e[0] === data.id);
    if (!entry) return;
    const session = new Session(entry);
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
    return { id: this.entry[0], step, history, elapsed, started, pencil };
  }

  get won() { return this.solution.every((n, i) => n === this.step.values[i]); }

  input(n: Cell, applyHint = false): boolean {
    const { selected: i, values, notes } = this.step;
    if (this.clues[i] || this.won) return false;
    const draft = !applyHint && this.pencil && n !== 0;
    if (draft ? !!values[i] : n === values[i] && !notes[i]) return false;
    this.history.push({ selected: i, values: values.slice(), notes: notes.slice() });
    this.started = true;
    if (draft) {
      notes[i]! ^= 1 << n;
    } else {
      values[i] = n;
      notes[i] = 0;
      if (n === this.solution[i]) {
        for (const j of Sudoku.peers[i]!) notes[j]! &= ~(1 << n);
      }
    }
    return true;
  }

  undo() {
    const previous = this.history.pop();
    if (previous) this.step = previous;
  }
}
