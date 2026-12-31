const fifteenGame = (): Game => {
  const SAVE_KEY = 'puzzle.fifteen.v1';
  const HISTORY_LIMIT = 300;

  let puzzle: Fifteen.FifteenPuzzle = Fifteen.generate('easy');
  let board: number[] = puzzle.initial.slice();
  let history: number[][] = [];
  let elapsed = 0;
  let hintTile = -1;
  let hintTimer = 0;

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.board) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Fifteen.generate(diff, raw.seed);
    const validBoard = (value: unknown): value is number[] =>
      Array.isArray(value) && value.length === p.size * p.size &&
      value.every(tile => Number.isInteger(tile) && tile >= 0 && tile < value.length) &&
      new Set(value).size === value.length && Fifteen.isSolvable(p.size, value);
    if (!validBoard(raw.board)) return false;
    puzzle = p;
    board = raw.board;
    history = Array.isArray(raw.history) ? raw.history.slice(-HISTORY_LIMIT).filter(validBoard) : [];
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintTile = -1;
    return true;
  }

  function resumable() {
    return !status() && board.some((tile, i) => tile !== puzzle.initial[i]);
  }

  loadSave();

  function rememberBoard() {
    history.push(board);
    if (history.length > HISTORY_LIMIT) history.shift();
  }

  function applySlide(idx: number): boolean {
    const next = Fifteen.slideAt(puzzle.size, board, idx);
    if (!next) return false;
    rememberBoard();
    board = next;
    hintTile = -1;
    return true;
  }

  const status = puzzleShell.boardStatus(() => Fifteen.isSolved(board));

  const controller: PuzzleController = {
    status,
    id: 'fifteen',
    title: tx => tx.fifteenTitle,
    intro: tx => tx.fifteenIntro,
    rules: tx => [tx.fifteenRules1, tx.fifteenRules2, tx.fifteenRules3],
    modeLabels: tx => [tx.fifteenModeA, tx.fifteenModeB],
    preview: () => svgPreviewById('fifteen'),
    resumable,
    getInfo: tx => {
      const solved = status();
      const totalTiles = puzzle.size * puzzle.size - 1;
      const ok = Fifteen.correctCount(board);
      return {
        statLabel: tx.fifteenStat,
        statValue: String(history.length),
        errorCount: 0,
        progressDone: ok,
        progressTotal: totalTiles,
        title: solved ? tx.won : tx.fifteenReady.replace('{n}', String(totalTiles)),
        subtitle: solved ? tx.wonSub.replace('{time}', '') : tx.fifteenSub,
        won: solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = Fifteen.generate(diff, seed);
      board = puzzle.initial.slice();
      history = [];
      elapsed = 0;
      hintTile = -1;
    },
    reset: () => {
      rememberBoard();
      board = puzzle.initial.slice();
      hintTile = -1;
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      board = prev;
      hintTile = -1;
      return true;
    },
    hint: tx => {
      const slide = Fifteen.analyzeSlide(puzzle.size, board);
      if (!slide) return null;
      hintTile = slide.index;
      hintTimer = performance.now() + 2600;
      const reason = slide.shortest !== null
        ? hintText('按步数从少到多检查，首次能复原的步数为 ', '按步數從少到多檢查，首次能復原的步數為 ',
          'Checking in order of path length, the first solution takes this many moves — ', '短い手順から調べた最短手数は ') + slide.shortest
        : hintText('比较两步内所有走法，方块离目标的横纵总距离从当前值到最小估计值（不保证最短）',
          '比較兩步內所有走法，方塊離目標的橫縱總距離從目前值到最小估計值（不保證最短）',
          'Total horizontal and vertical distances to goal, now and best within two moves (estimate only)',
          '目標までの縦横の距離の合計、現在と2手以内の最小値（最短保証なし）') + ' ' + slide.before + ' → ' + slide.bestScore;
      return reason + '\n' + board[slide.index] + ' → □  ' + tx.fifteenHintSlide;
    },
    onPointerDown: (x, y, button, _altMode, w, h) => {
      if (button !== 0 || status()) return 'none';
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.size, (h - pad * 2) / puzzle.size));
      const ox = Math.floor((w - cell * puzzle.size) / 2);
      const oy = Math.floor((h - cell * puzzle.size) / 2);
      const c = Math.floor((x - ox) / cell);
      const r = Math.floor((y - oy) / cell);
      if (r < 0 || r >= puzzle.size || c < 0 || c >= puzzle.size) return 'none';
      return puzzleShell.move(applySlide(r * puzzle.size + c));
    },
    onArrow: (dr, dc) => {
      if (status()) return 'none';
      const blank = board.indexOf(0);
      const br = Math.floor(blank / puzzle.size);
      const bc = blank % puzzle.size;
      // Pressing ArrowUp slides the tile BELOW the blank upward into the blank
      const tr = br - dr;
      const tc = bc - dc;
      if (tr < 0 || tr >= puzzle.size || tc < 0 || tc >= puzzle.size) return 'none';
      return puzzleShell.move(applySlide(tr * puzzle.size + tc));
    },
    draw: (ctx, w, h, colors, now) => {
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.size, (h - pad * 2) / puzzle.size));
      const bw = cell * puzzle.size;
      const ox = Math.floor((w - bw) / 2);
      const oy = Math.floor((h - bw) / 2);

      // Tray background
      ctx.fillStyle = colors.key;
      ctx.beginPath();
      ctx.roundRect(ox - 6, oy - 6, bw + 12, bw + 12, 12);
      ctx.fill();

      const gap = Math.max(4, Math.round(cell * 0.06));
      for (let i = 0; i < board.length; i++) {
        const val = board[i]!;
        if (val === 0) continue;
        const r = Math.floor(i / puzzle.size);
        const c = i % puzzle.size;
        const x = ox + c * cell + gap / 2;
        const y = oy + r * cell + gap / 2;
        const s = cell - gap;
        const inPlace = val === i + 1;
        const isHint = i === hintTile && puzzleShell.highlight(now, hintTimer);

        ctx.fillStyle = isHint
          ? '#f59e0b'
          : inPlace
            ? (colors.dark ? '#1e3a5f' : '#dbeafe')
            : colors.surface;
        ctx.strokeStyle = isHint ? '#d97706' : inPlace ? colors.accent : colors.line;
        ctx.lineWidth = isHint ? 3 : 1.8;
        ctx.beginPath();
        ctx.roundRect(x, y, s, s, Math.max(6, cell * 0.12));
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHint
          ? '#ffffff'
          : inPlace
            ? colors.accent
            : colors.ink;
        ctx.font = `800 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(val), x + s / 2, y + s / 2 + 1);
      }
    },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey: SAVE_KEY,
    snapshot: () => ({ difficulty: puzzle.difficulty, seed: puzzle.seed, board, history }),
  };

  return puzzleShell.register(controller);
};

registerBundle('fifteen', () => [fifteenGame()]);
