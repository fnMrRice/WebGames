interface Finish {
  seed: string;
  elapsed: number;
  finishedAt: number;
}

interface Standings {
  count: number;
  best: Finish[];
}

function validFinish(value: unknown): value is Finish {
  return isObject(value) && typeof value.seed === 'string' && !!value.seed.trim() &&
    typeof value.elapsed === 'number' && Number.isSafeInteger(value.elapsed) && value.elapsed >= 0 &&
    typeof value.finishedAt === 'number' && Number.isSafeInteger(value.finishedAt) &&
    value.finishedAt >= 0 && value.finishedAt <= 8.64e15;
}

function compareFinishes(a: Finish, b: Finish) {
  return a.elapsed - b.elapsed || a.finishedAt - b.finishedAt;
}

function formatDuration(ms: number, precise = false) {
  const seconds = Math.floor(ms / 1000);
  const clock = [Math.floor(seconds/60), seconds%60].map(n => String(n).padStart(2,'0')).join(':');
  return precise ? clock + '.' + String(Math.floor(ms % 1000)).padStart(3,'0') : clock;
}

class SudokuRecords {
  private readonly boards: Record<string, Standings> = {};
  private limit = 10;
  autoAssist = true;

  get capacity() { return this.limit; }

  setCapacity(n: number) {
    if (!Number.isInteger(n) || n < 1 || n > 100) return false;
    this.limit = n;
    for (const board of Object.values(this.boards)) board.best.splice(n);
    return true;
  }

  standings(variant: Variant, level: Level, assisted: boolean): Standings {
    const key = variant + '.' + level + (assisted ? '.assisted' : '.clear');
    return this.boards[key] ??= { count: 0, best: [] };
  }

  // An undo after winning must not submit the same attempt again.
  finish(game: Session, now = Date.now()) {
    if (!game.won || game.recorded || game.imported) return;
    const board = this.standings(variantOf(game.entry),difficultyOf(game.entry),game.assisted);
    const result: Finish = { seed: game.seed, elapsed: Math.floor(game.elapsed), finishedAt: now };
    board.count++;
    board.best.push(result);
    board.best.sort(compareFinishes);
    board.best.splice(this.limit);
    game.recorded = true;
    return { result, rank: board.best.indexOf(result) + 1 };
  }

  static restore(data: unknown) {
    const records = new SudokuRecords();
    if (!isObject(data)) return records;
    if (typeof data.limit === 'number') records.setCapacity(data.limit);
    records.autoAssist = data.autoAssist !== false;
    if (!isObject(data.boards)) return records;
    for (const [key, board] of Object.entries(data.boards)) {
      if (!/^(sudoku|jigsaw)\.[012]\.(clear|assisted)$/.test(key) ||
          !isObject(board) || !Array.isArray(board.best)) continue;
      const valid = board.best.filter(validFinish);
      const count = typeof board.count === 'number' && Number.isSafeInteger(board.count)
        ? Math.max(board.count, valid.length) : valid.length;
      records.boards[key] = { count, best: valid.sort(compareFinishes).slice(0,records.limit) };
    }
    return records;
  }
}
