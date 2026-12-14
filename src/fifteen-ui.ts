const fifteenGame = (): Game => {
  const SAVE_KEY = 'puzzle.fifteen.v1';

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
    if (raw.board.length !== p.size * p.size) return false;
    puzzle = p;
    board = raw.board.map(v => Number(v) || 0);
    history = [];
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintTile = -1;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, board, elapsed });
  }

  function applySlide(idx: number): boolean {
    const next = Fifteen.slideAt(puzzle.size, board, idx);
    if (!next) return false;
    history.push(board.slice());
    if (history.length > 300) history.shift();
    board = next;
    hintTile = -1;
    persist();
    return true;
  }

  const controller: PuzzleController = {
    id: 'fifteen',
    title: tx => tx.fifteenTitle,
    intro: tx => tx.fifteenIntro,
    rules: tx => [tx.fifteenRules1, tx.fifteenRules2, tx.fifteenRules3],
    modeLabels: tx => [tx.fifteenModeA, tx.fifteenModeB],
    preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--key)"/>
      <g fill="var(--surface)" stroke="var(--line)" stroke-width="1.4">
        <rect x="13" y="13" width="29" height="29" rx="5"/><rect x="45.5" y="13" width="29" height="29" rx="5"/><rect x="78" y="13" width="29" height="29" rx="5"/>
        <rect x="13" y="45.5" width="29" height="29" rx="5"/><rect x="45.5" y="45.5" width="29" height="29" rx="5"/><rect x="78" y="45.5" width="29" height="29" rx="5"/>
        <rect x="13" y="78" width="29" height="29" rx="5"/><rect x="45.5" y="78" width="29" height="29" rx="5"/>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="800" font-size="14" text-anchor="middle" fill="var(--ink)">
        <text x="27.5" y="33">1</text><text x="60" y="33">2</text><text x="92.5" y="33">3</text>
        <text x="27.5" y="65.5">4</text><text x="60" y="65.5">5</text><text x="92.5" y="65.5">6</text>
        <text x="27.5" y="98">7</text><text x="60" y="98" fill="var(--accent)">8</text>
      </g>
    `),
    resumable: () => {
      if (loadSave()) return true;
      puzzle = Fifteen.generate('easy');
      board = puzzle.initial.slice();
      return false;
    },
    getInfo: tx => {
      const solved = Fifteen.isSolved(board);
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
      persist();
    },
    reset: () => {
      history.push(board.slice());
      board = puzzle.initial.slice();
      hintTile = -1;
      persist();
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      board = prev;
      hintTile = -1;
      persist();
      return true;
    },
    hint: tx => {
      const idx = Fifteen.getHintTile(puzzle.size, board);
      if (idx < 0) return null;
      hintTile = idx;
      hintTimer = performance.now() + 2600;
      return tx.fifteenHintSlide;
    },
    onPointerDown: (x, y, button, _altMode, w, h) => {
      if (button !== 0 || Fifteen.isSolved(board)) return false;
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.size, (h - pad * 2) / puzzle.size));
      const ox = Math.floor((w - cell * puzzle.size) / 2);
      const oy = Math.floor((h - cell * puzzle.size) / 2);
      const c = Math.floor((x - ox) / cell);
      const r = Math.floor((y - oy) / cell);
      if (r < 0 || r >= puzzle.size || c < 0 || c >= puzzle.size) return false;
      return applySlide(r * puzzle.size + c);
    },
    onArrow: (dr, dc) => {
      if (Fifteen.isSolved(board)) return false;
      const blank = board.indexOf(0);
      const br = Math.floor(blank / puzzle.size);
      const bc = blank % puzzle.size;
      // Pressing ArrowUp slides the tile BELOW the blank upward into the blank
      const tr = br - dr;
      const tc = bc - dc;
      if (tr < 0 || tr >= puzzle.size || tc < 0 || tc >= puzzle.size) return false;
      return applySlide(tr * puzzle.size + tc);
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
        const isHint = i === hintTile && now < hintTimer;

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
    persist,
  };

  return puzzleShell.register(controller);
};

registerBundle('fifteen', () => [fifteenGame()]);
