const crosssumsGame = (): Game => {
  const SAVE_KEY = 'puzzle.crosssums.v1';

  let puzzle: CrossSums.CrossSumsPuzzle = CrossSums.generate('easy');
  let values: number[] = new Array(puzzle.width * puzzle.height).fill(0);
  let notes: number[] = new Array(puzzle.width * puzzle.height).fill(0);
  let history: { values: number[]; notes: number[] }[] = [];
  let selected = -1;
  let elapsed = 0;
  let hintCell = -1;
  let hintTimer = 0;

  function firstWhite(p: CrossSums.CrossSumsPuzzle): number {
    return p.solid.findIndex(s => !s);
  }

  function initState() {
    values = new Array(puzzle.width * puzzle.height).fill(0);
    notes = new Array(puzzle.width * puzzle.height).fill(0);
    history = [];
    selected = firstWhite(puzzle);
    hintCell = -1;
  }

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.values) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = CrossSums.generate(diff, raw.seed);
    if (raw.values.length !== p.width * p.height) return false;
    puzzle = p;
    values = raw.values.map((v, i) => (p.solid[i] ? 0 : (typeof v === 'number' && v >= 0 && v <= 9 ? v : 0)));
    notes = Array.isArray(raw.notes) && raw.notes.length === p.width * p.height
      ? raw.notes.map(v => Number(v) || 0)
      : new Array(p.width * p.height).fill(0);
    history = [];
    selected = firstWhite(p);
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintCell = -1;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, values, notes, elapsed });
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
    id: 'crosssums',
    title: tx => tx.crosssumsTitle,
    intro: tx => tx.crosssumsIntro,
    rules: tx => [tx.crosssumsRules1, tx.crosssumsRules2, tx.crosssumsRules3],
    modeLabels: tx => [tx.crosssumsModeA, tx.crosssumsModeB],
    numberPad: () => 9,
    preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="104" height="104" rx="8" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
      <rect x="8" y="8" width="104" height="35" fill="#25323d"/>
      <rect x="8" y="8" width="35" height="104" fill="#25323d"/>
      <g stroke="var(--line)" stroke-width="1.2">
        <line x1="43" y1="8" x2="43" y2="112"/><line x1="77" y1="8" x2="77" y2="112"/>
        <line x1="8" y1="43" x2="112" y2="43"/><line x1="8" y1="77" x2="112" y2="77"/>
      </g>
      <g stroke="rgba(255,255,255,0.4)" stroke-width="1">
        <line x1="43" y1="8" x2="77" y2="43"/><line x1="77" y1="8" x2="112" y2="43"/>
        <line x1="8" y1="43" x2="43" y2="77"/><line x1="8" y1="77" x2="43" y2="112"/>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="11" fill="#f8fafc" text-anchor="middle">
        <text x="54" y="36">4</text><text x="88" y="36">6</text>
        <text x="33" y="56">3</text><text x="33" y="90">7</text>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="18" fill="var(--ink)" text-anchor="middle">
        <text x="60" y="66">1</text><text x="95" y="66" fill="var(--accent)">2</text>
        <text x="60" y="100">3</text><text x="95" y="100">4</text>
      </g>
    `),
    resumable: () => {
      if (loadSave()) return true;
      puzzle = CrossSums.generate('easy');
      initState();
      return false;
    },
    getInfo: tx => {
      const v = CrossSums.validate(puzzle, values);
      return {
        statLabel: tx.crosssumsStat,
        statValue: `${v.filledCount}/${v.totalWhite}`,
        errorCount: v.errorCount,
        progressDone: v.filledCount,
        progressTotal: Math.max(1, v.totalWhite),
        title: v.solved ? tx.won : tx.crosssumsReady,
        subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.crosssumsSub,
        won: v.solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = CrossSums.generate(diff, seed);
      initState();
      elapsed = 0;
      persist();
    },
    reset: () => {
      history.push({ values: values.slice(), notes: notes.slice() });
      values = new Array(puzzle.width * puzzle.height).fill(0);
      notes = new Array(puzzle.width * puzzle.height).fill(0);
      hintCell = -1;
      persist();
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      values = prev.values;
      notes = prev.notes;
      hintCell = -1;
      persist();
      return true;
    },
    hint: tx => {
      const h = CrossSums.getHint(puzzle, values);
      if (!h) return null;
      selected = h.index;
      hintCell = h.index;
      hintTimer = performance.now() + 2600;
      return h.fix ? tx.crosssumsHintFix : tx.crosssumsHintPlace.replace('{n}', String(h.value));
    },
    onPointerDown: (x, y, button, _altMode, w, h) => {
      const idx = cellAt(x, y, w, h);
      if (idx < 0 || puzzle.solid[idx]) return false;
      selected = idx;
      if (button === 2 && (values[idx] !== 0 || notes[idx] !== 0)) {
        history.push({ values: values.slice(), notes: notes.slice() });
        values[idx] = 0;
        notes[idx] = 0;
        persist();
      }
      hintCell = -1;
      return true;
    },
    onDigit: (digit, altMode) => {
      if (selected < 0 || puzzle.solid[selected]) return false;
      if (digit < 0 || digit > 9) return false;
      history.push({ values: values.slice(), notes: notes.slice() });
      if (history.length > 200) history.shift();
      if (digit === 0) {
        values[selected] = 0;
        notes[selected] = 0;
      } else if (altMode) {
        values[selected] = 0;
        notes[selected] = notes[selected]! ^ (1 << digit);
      } else {
        values[selected] = values[selected] === digit ? 0 : digit;
        notes[selected] = 0;
      }
      hintCell = -1;
      persist();
      return true;
    },
    onArrow: (dr, dc) => {
      if (selected < 0) {
        selected = firstWhite(puzzle);
        return true;
      }
      let r = Math.floor(selected / puzzle.width);
      let c = selected % puzzle.width;
      for (let step = 0; step < puzzle.width * puzzle.height; step++) {
        r = (r + dr + puzzle.height) % puzzle.height;
        c = (c + dc + puzzle.width) % puzzle.width;
        const ni = r * puzzle.width + c;
        if (!puzzle.solid[ni]) {
          selected = ni;
          return true;
        }
      }
      return false;
    },
    draw: (ctx, w, h, colors, now) => {
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
      const bw = cell * puzzle.width;
      const bh = cell * puzzle.height;
      const ox = Math.floor((w - bw) / 2);
      const oy = Math.floor((h - bh) / 2);

      const v = CrossSums.validate(puzzle, values);
      const badCells = new Set(v.badCells);
      const badAcross = new Set(v.badAcross);
      const badDown = new Set(v.badDown);
      const okAcross = new Set(v.okAcross);
      const okDown = new Set(v.okDown);

      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      for (let i = 0; i < puzzle.width * puzzle.height; i++) {
        const r = Math.floor(i / puzzle.width);
        const c = i % puzzle.width;
        const x = ox + c * cell;
        const y = oy + r * cell;

        if (puzzle.solid[i]) {
          ctx.fillStyle = colors.dark ? '#111827' : '#25323d';
          ctx.fillRect(x, y, cell, cell);
          const ac = puzzle.acrossClues[i]!;
          const dc = puzzle.downClues[i]!;
          if (ac > 0 || dc > 0) {
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + cell, y + cell);
            ctx.stroke();

            ctx.font = `700 ${Math.max(10, Math.round(cell * 0.28))}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (ac > 0) {
              ctx.fillStyle = badAcross.has(i) ? '#f87171' : okAcross.has(i) ? '#34d399' : '#f8fafc';
              ctx.fillText(String(ac), x + cell * 0.72, y + cell * 0.28);
            }
            if (dc > 0) {
              ctx.fillStyle = badDown.has(i) ? '#f87171' : okDown.has(i) ? '#34d399' : '#f8fafc';
              ctx.fillText(String(dc), x + cell * 0.28, y + cell * 0.74);
            }
          }
        } else {
          if (badCells.has(i)) {
            ctx.fillStyle = colors.dark ? 'rgba(239,68,68,0.28)' : 'rgba(239,68,68,0.16)';
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          }
          if (i === selected) {
            ctx.fillStyle = colors.dark ? 'rgba(96,165,250,0.22)' : 'rgba(37,99,235,0.14)';
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          }

          const val = values[i]!;
          if (val > 0) {
            ctx.fillStyle = badCells.has(i) ? '#ef4444' : colors.ink;
            ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(val), x + cell / 2, y + cell / 2 + 1);
          } else if (notes[i]! > 0) {
            ctx.fillStyle = colors.muted;
            ctx.font = `600 ${Math.max(9, Math.round(cell * 0.22))}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let d = 1; d <= 9; d++) {
              if ((notes[i]! & (1 << d)) === 0) continue;
              const gr = Math.floor((d - 1) / 3);
              const gc = (d - 1) % 3;
              ctx.fillText(String(d), x + cell * (0.22 + gc * 0.28), y + cell * (0.24 + gr * 0.26));
            }
          }

          if (i === hintCell && now < hintTimer) {
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
          }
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

      if (selected >= 0) {
        const sr = Math.floor(selected / puzzle.width);
        const sc = selected % puzzle.width;
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(ox + sc * cell + 1.5, oy + sr * cell + 1.5, cell - 3, cell - 3);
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

registerBundle('crosssums', () => [crosssumsGame()]);
