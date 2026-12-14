const rangeGame = (): Game => {
  const SAVE_KEY = 'puzzle.range.v1';

  let puzzle: RangePuzzle.RangePuzzle = RangePuzzle.generate('easy');
  let marks: RangePuzzle.CellMark[] = new Array(puzzle.width * puzzle.height).fill(0);
  let history: RangePuzzle.CellMark[][] = [];
  let elapsed = 0;
  let hintCell = -1;
  let hintTimer = 0;
  let dragMode: RangePuzzle.CellMark | null = null;
  let dragChanged = false;
  let preDragSnap: RangePuzzle.CellMark[] | null = null;

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.marks) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = RangePuzzle.generate(diff, raw.seed);
    if (raw.marks.length !== p.width * p.height) return false;
    puzzle = p;
    marks = raw.marks.map((v, i) => (p.clues[i]! > 0 ? 0 : (v === 1 || v === 2 ? v : 0)));
    history = [];
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintCell = -1;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, marks, elapsed });
  }

  function cellAt(x: number, y: number, w: number, h: number): number {
    const pad = 16;
    const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
    const ox = Math.floor((w - cell * puzzle.width) / 2);
    const oy = Math.floor((h - cell * puzzle.height) / 2);
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= puzzle.height || c < 0 || c >= puzzle.width) return -1;
    return r * puzzle.width + c;
  }

  const controller: PuzzleController = {
    id: 'range',
    title: tx => tx.rangeTitle,
    intro: tx => tx.rangeIntro,
    rules: tx => [tx.rangeRules1, tx.rangeRules2, tx.rangeRules3],
    modeLabels: tx => [tx.rangeModeA, tx.rangeModeB],
    preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)"/>
      <g stroke="var(--line)" stroke-width="1.5">
        <line x1="34" y1="8" x2="34" y2="112"/><line x1="60" y1="8" x2="60" y2="112"/><line x1="86" y1="8" x2="86" y2="112"/>
        <line x1="8" y1="34" x2="112" y2="34"/><line x1="8" y1="60" x2="112" y2="60"/><line x1="8" y1="86" x2="112" y2="86"/>
      </g>
      <rect x="35" y="9" width="24" height="24" rx="3" fill="#25323d"/>
      <rect x="87" y="35" width="24" height="24" rx="3" fill="#25323d"/>
      <rect x="9" y="61" width="24" height="24" rx="3" fill="#25323d"/>
      <rect x="61" y="87" width="24" height="24" rx="3" fill="#25323d"/>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
        <text x="21" y="26">2</text>
        <text x="73" y="52">4</text>
        <text x="47" y="78">5</text>
        <text x="99" y="104">2</text>
      </g>
    `),
    resumable: () => {
      if (loadSave()) return true;
      puzzle = RangePuzzle.generate('easy');
      marks = new Array(puzzle.width * puzzle.height).fill(0);
      return false;
    },
    getInfo: tx => {
      const v = RangePuzzle.validate(puzzle, marks);
      return {
        statLabel: tx.rangeStat,
        statValue: `${v.satisfiedClues.length}/${v.totalClues}`,
        errorCount: v.errorCount,
        progressDone: v.satisfiedClues.length,
        progressTotal: Math.max(1, v.totalClues),
        title: v.solved ? tx.won : tx.rangeReady,
        subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.rangeSub,
        won: v.solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = RangePuzzle.generate(diff, seed);
      marks = new Array(puzzle.width * puzzle.height).fill(0);
      history = [];
      elapsed = 0;
      hintCell = -1;
      persist();
    },
    reset: () => {
      if (marks.every(m => m === 0)) return;
      history.push(marks.slice());
      marks = new Array(puzzle.width * puzzle.height).fill(0);
      hintCell = -1;
      persist();
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      marks = prev;
      hintCell = -1;
      persist();
      return true;
    },
    hint: tx => {
      const h = RangePuzzle.getHint(puzzle, marks);
      if (!h) return null;
      hintCell = h.index;
      hintTimer = performance.now() + 2600;
      return h.value === 1 ? tx.rangeHintWall : tx.rangeHintWhite;
    },
    onPointerDown: (x, y, button, altMode, w, h) => {
      const idx = cellAt(x, y, w, h);
      if (idx < 0 || puzzle.clues[idx]! > 0) return false;
      const isWhiteMode = button === 2 || (button === 0 && altMode);
      const target: RangePuzzle.CellMark = isWhiteMode ? 2 : 1;
      const nextVal: RangePuzzle.CellMark = marks[idx] === target ? 0 : target;
      preDragSnap = marks.slice();
      dragMode = nextVal;
      dragChanged = true;
      marks[idx] = nextVal;
      hintCell = -1;
      return true;
    },
    onPointerMove: (x, y, buttons, _altMode, w, h) => {
      if (dragMode === null || buttons === 0) return false;
      const idx = cellAt(x, y, w, h);
      if (idx < 0 || puzzle.clues[idx]! > 0) return false;
      if (marks[idx] === dragMode) return false;
      marks[idx] = dragMode;
      dragChanged = true;
      return true;
    },
    onPointerUp: () => {
      if (dragChanged && preDragSnap) {
        history.push(preDragSnap);
        if (history.length > 200) history.shift();
        persist();
      }
      dragMode = null;
      dragChanged = false;
      preDragSnap = null;
      return false;
    },
    onPointerLeave: () => {
      if (dragChanged && preDragSnap) {
        history.push(preDragSnap);
        persist();
      }
      dragMode = null;
      dragChanged = false;
      preDragSnap = null;
    },
    draw: (ctx, w, h, colors, now) => {
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
      const bw = cell * puzzle.width;
      const bh = cell * puzzle.height;
      const ox = Math.floor((w - bw) / 2);
      const oy = Math.floor((h - bh) / 2);

      const v = RangePuzzle.validate(puzzle, marks);
      const badWallSet = new Set(v.badWalls);
      const badClueSet = new Set(v.badClues);
      const satClueSet = new Set(v.satisfiedClues);

      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      for (let i = 0; i < puzzle.width * puzzle.height; i++) {
        const r = Math.floor(i / puzzle.width);
        const c = i % puzzle.width;
        const x = ox + c * cell;
        const y = oy + r * cell;
        const m = marks[i]!;
        const clue = puzzle.clues[i]!;

        if (m === 1) {
          ctx.fillStyle = badWallSet.has(i) ? '#dc2626' : (colors.dark ? '#0f172a' : '#25323d');
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        } else if (m === 2) {
          ctx.fillStyle = colors.dark ? 'rgba(96,165,250,0.12)' : 'rgba(37,99,235,0.08)';
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          ctx.fillStyle = colors.muted;
          ctx.beginPath();
          ctx.arc(x + cell / 2, y + cell / 2, Math.max(2.5, cell * 0.08), 0, Math.PI * 2);
          ctx.fill();
        }

        if (clue > 0) {
          if (satClueSet.has(i)) {
            ctx.fillStyle = colors.dark ? 'rgba(52,211,153,0.14)' : 'rgba(22,163,74,0.10)';
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          } else if (badClueSet.has(i)) {
            ctx.fillStyle = colors.dark ? 'rgba(239,68,68,0.2)' : 'rgba(220,38,38,0.12)';
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          }
          ctx.fillStyle = badClueSet.has(i)
            ? '#ef4444'
            : satClueSet.has(i)
              ? (colors.dark ? '#34d399' : '#15803d')
              : colors.ink;
          ctx.font = `700 ${Math.round(cell * 0.44)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(clue), x + cell / 2, y + cell / 2 + 1);
        }

        if (i === hintCell && now < hintTimer) {
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
        }
      }

      // Grid lines
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      for (let r = 0; r <= puzzle.height; r++) {
        ctx.beginPath();
        ctx.moveTo(ox, oy + r * cell + 0.5);
        ctx.lineTo(ox + bw, oy + r * cell + 0.5);
        ctx.stroke();
      }
      for (let c = 0; c <= puzzle.width; c++) {
        ctx.beginPath();
        ctx.moveTo(ox + c * cell + 0.5, oy);
        ctx.lineTo(ox + c * cell + 0.5, oy + bh);
        ctx.stroke();
      }
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, bw, bh);
    },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  };

  return puzzleShell.register(controller);
};

registerBundle('range', () => [rangeGame()]);
