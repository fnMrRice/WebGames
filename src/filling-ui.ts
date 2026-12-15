const fillingGame = (): Game => {
  const SAVE_KEY = 'puzzle.filling.v1';

  const LIGHT_TINTS = [
    'transparent',
    'rgba(239,68,68,0.12)',
    'rgba(245,158,11,0.14)',
    'rgba(16,185,129,0.13)',
    'rgba(59,130,246,0.13)',
    'rgba(139,92,246,0.13)',
    'rgba(236,72,153,0.13)',
    'rgba(20,184,166,0.13)',
  ];
  const DARK_TINTS = [
    'transparent',
    'rgba(248,113,113,0.16)',
    'rgba(251,191,36,0.16)',
    'rgba(52,211,153,0.16)',
    'rgba(96,165,250,0.16)',
    'rgba(167,139,250,0.16)',
    'rgba(244,114,182,0.16)',
    'rgba(45,212,191,0.16)',
  ];

  let puzzle: Filling.FillingPuzzle = Filling.generate('easy');
  let values: number[] = puzzle.givens.slice();
  let notes: number[] = new Array(puzzle.width * puzzle.height).fill(0);
  let history: { values: number[]; notes: number[] }[] = [];
  let selected = -1;
  let elapsed = 0;
  let hintCell = -1;
  let hintTimer = 0;

  function initState() {
    values = puzzle.givens.slice();
    notes = new Array(puzzle.width * puzzle.height).fill(0);
    history = [];
    selected = values.findIndex(v => v === 0);
    hintCell = -1;
  }

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.values) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Filling.generate(diff, raw.seed);
    if (raw.values.length !== p.width * p.height) return false;
    puzzle = p;
    values = raw.values.map((v, i) => (p.givens[i]! > 0 ? p.givens[i]! : (typeof v === 'number' && v >= 0 && v <= p.maxDigit ? v : 0)));
    notes = Array.isArray(raw.notes) && raw.notes.length === p.width * p.height
      ? raw.notes.map(v => Number(v) || 0)
      : new Array(p.width * p.height).fill(0);
    history = [];
    selected = values.findIndex(v => v === 0);
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintCell = -1;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, values, notes, elapsed });
  }

  if (!loadSave()) selected = values.findIndex(v => v === 0);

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
    id: 'filling',
    title: tx => tx.fillingTitle,
    intro: tx => tx.fillingIntro,
    rules: tx => [tx.fillingRules1, tx.fillingRules2, tx.fillingRules3],
    modeLabels: tx => [tx.fillingModeA, tx.fillingModeB],
    numberPad: () => puzzle.maxDigit,
    preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="104" height="104" rx="10" fill="var(--surface)"/>
      <rect x="9" y="9" width="50" height="50" fill="rgba(59,130,246,0.18)"/>
      <rect x="61" y="9" width="50" height="24" fill="rgba(245,158,11,0.2)"/>
      <rect x="61" y="35" width="50" height="50" fill="rgba(16,185,129,0.18)"/>
      <rect x="9" y="61" width="50" height="50" fill="rgba(139,92,246,0.18)"/>
      <g stroke="var(--line)" stroke-width="1.2">
        <line x1="34" y1="8" x2="34" y2="112"/><line x1="86" y1="8" x2="86" y2="112"/>
        <line x1="8" y1="34" x2="112" y2="34"/><line x1="8" y1="86" x2="112" y2="86"/>
      </g>
      <g stroke="var(--ink)" stroke-width="2.4" fill="none">
        <line x1="60" y1="8" x2="60" y2="112"/>
        <line x1="8" y1="60" x2="60" y2="60"/>
        <line x1="60" y1="34" x2="112" y2="34"/>
        <line x1="60" y1="86" x2="112" y2="86"/>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
        <text x="21" y="26">4</text><text x="47" y="52">4</text>
        <text x="73" y="26">2</text><text x="99" y="26">2</text>
        <text x="21" y="104">4</text><text x="73" y="78">4</text>
        <text x="73" y="104">2</text>
      </g>
    `),
    resumable: () => !Filling.validate(puzzle, values).solved && values.some((v, i) => v !== puzzle.givens[i]),
    getInfo: tx => {
      const v = Filling.validate(puzzle, values);
      return {
        statLabel: tx.fillingStat,
        statValue: `${v.filledCount}/${v.totalCells}`,
        errorCount: v.errorCount,
        progressDone: v.filledCount,
        progressTotal: v.totalCells,
        title: v.solved ? tx.won : tx.fillingReady,
        subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.fillingSub,
        won: v.solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = Filling.generate(diff, seed);
      initState();
      elapsed = 0;
      persist();
    },
    reset: () => {
      history.push({ values: values.slice(), notes: notes.slice() });
      values = puzzle.givens.slice();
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
      const h = Filling.getHint(puzzle, values);
      if (!h) return null;
      selected = h.index;
      hintCell = h.index;
      hintTimer = performance.now() + 2600;
      return h.fix ? tx.fillingHintFix : tx.fillingHintPlace.replace('{n}', String(h.value));
    },
    onPointerDown: (x, y, button, _altMode, w, h) => {
      const idx = cellAt(x, y, w, h);
      if (idx < 0) return false;
      selected = idx;
      if (button === 2 && puzzle.givens[idx] === 0) {
        if (values[idx] !== 0 || notes[idx] !== 0) {
          history.push({ values: values.slice(), notes: notes.slice() });
          values[idx] = 0;
          notes[idx] = 0;
          persist();
        }
      }
      hintCell = -1;
      return true;
    },
    onDigit: (digit, altMode) => {
      if (selected < 0 || puzzle.givens[selected]! > 0) return false;
      if (digit > puzzle.maxDigit) return false;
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
        selected = 0;
        return true;
      }
      const r = (Math.floor(selected / puzzle.width) + dr + puzzle.height) % puzzle.height;
      const c = (selected % puzzle.width + dc + puzzle.width) % puzzle.width;
      selected = r * puzzle.width + c;
      return true;
    },
    draw: (ctx, w, h, colors, now) => {
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
      const bw = cell * puzzle.width;
      const bh = cell * puzzle.height;
      const ox = Math.floor((w - bw) / 2);
      const oy = Math.floor((h - bh) / 2);

      const v = Filling.validate(puzzle, values);
      const badSet = new Set(v.badCells);
      const compSet = new Set(v.completeCells);
      const tints = colors.dark ? DARK_TINTS : LIGHT_TINTS;

      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      for (let i = 0; i < puzzle.width * puzzle.height; i++) {
        const r = Math.floor(i / puzzle.width);
        const c = i % puzzle.width;
        const x = ox + c * cell;
        const y = oy + r * cell;
        const val = values[i]!;

        if (badSet.has(i)) {
          ctx.fillStyle = colors.dark ? 'rgba(239,68,68,0.28)' : 'rgba(239,68,68,0.16)';
          ctx.fillRect(x, y, cell, cell);
        } else if (compSet.has(i) && val > 0) {
          ctx.fillStyle = tints[val % tints.length]!;
          ctx.fillRect(x, y, cell, cell);
        }

        if (i === selected) {
          ctx.fillStyle = colors.dark ? 'rgba(96,165,250,0.22)' : 'rgba(37,99,235,0.14)';
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        }

        if (val > 0) {
          const isGiven = puzzle.givens[i]! > 0;
          ctx.fillStyle = badSet.has(i)
            ? '#ef4444'
            : isGiven
              ? colors.ink
              : colors.accent;
          ctx.font = `${isGiven ? 800 : 600} ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(val), x + cell / 2, y + cell / 2 + 1);
        } else if (notes[i]! > 0) {
          ctx.fillStyle = colors.muted;
          ctx.font = `600 ${Math.max(9, Math.round(cell * 0.22))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (let d = 1; d <= puzzle.maxDigit; d++) {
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

      // Thin grid lines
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

      // Bold borders between different filled digits
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.4;
      for (let r = 0; r < puzzle.height; r++) {
        for (let c = 0; c < puzzle.width; c++) {
          const i = r * puzzle.width + c;
          const a = values[i]!;
          if (c + 1 < puzzle.width) {
            const b = values[i + 1]!;
            if (a > 0 && b > 0 && a !== b) {
              ctx.beginPath();
              ctx.moveTo(ox + (c + 1) * cell, oy + r * cell);
              ctx.lineTo(ox + (c + 1) * cell, oy + (r + 1) * cell);
              ctx.stroke();
            }
          }
          if (r + 1 < puzzle.height) {
            const b = values[i + puzzle.width]!;
            if (a > 0 && b > 0 && a !== b) {
              ctx.beginPath();
              ctx.moveTo(ox + c * cell, oy + (r + 1) * cell);
              ctx.lineTo(ox + (c + 1) * cell, oy + (r + 1) * cell);
              ctx.stroke();
            }
          }
        }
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

registerBundle('filling', () => [fillingGame()]);
