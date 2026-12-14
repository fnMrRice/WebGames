const undeadGame = (): Game => {
  const SAVE_KEY = 'puzzle.undead.v1';

  let puzzle: Undead.UndeadPuzzle = Undead.generate('easy');
  let values: Undead.Monster[] = new Array(puzzle.width * puzzle.height).fill(0);
  let history: Undead.Monster[][] = [];
  let selected = -1;
  let elapsed = 0;
  let hintCell = -1;
  let hintTimer = 0;

  function firstSlot(p: Undead.UndeadPuzzle): number {
    return p.mirrors.findIndex(m => m === 0);
  }

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.values) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Undead.generate(diff, raw.seed);
    if (raw.values.length !== p.width * p.height) return false;
    puzzle = p;
    values = raw.values.map((v, i) => (p.mirrors[i] !== 0 ? 0 : (v === 1 || v === 2 || v === 3 ? v : 0)));
    history = [];
    selected = firstSlot(p);
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintCell = -1;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, values, elapsed });
  }

  function layout(w: number, h: number) {
    const headerH = 30;
    const availW = w - 16;
    const availH = h - headerH - 12;
    const cell = Math.floor(Math.min(availW / (puzzle.width + 1.6), availH / (puzzle.height + 1.6)));
    const bw = cell * puzzle.width;
    const bh = cell * puzzle.height;
    const ox = Math.floor((w - bw) / 2);
    const oy = Math.floor(headerH + (availH - bh) / 2);
    return { cell, bw, bh, ox, oy, headerH };
  }

  function cellAt(x: number, y: number, w: number, h: number): number {
    const { cell, ox, oy } = layout(w, h);
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= puzzle.height || c < 0 || c >= puzzle.width) return -1;
    return r * puzzle.width + c;
  }

  const MONSTER_LABELS = ['', 'G', 'V', 'Z'];

  const controller: PuzzleController = {
    id: 'undead',
    title: tx => tx.undeadTitle,
    intro: tx => tx.undeadIntro,
    rules: tx => [tx.undeadRules1, tx.undeadRules2, tx.undeadRules3],
    modeLabels: tx => [tx.undeadModeA, tx.undeadModeB],
    numberPad: () => 3,
    preview: () => puzzleShell.svgPreview(`
      <rect x="20" y="20" width="80" height="80" rx="8" fill="var(--surface)" stroke="var(--ink)" stroke-width="1.8"/>
      <g stroke="var(--line)" stroke-width="1.2">
        <line x1="47" y1="20" x2="47" y2="100"/><line x1="73" y1="20" x2="73" y2="100"/>
        <line x1="20" y1="47" x2="100" y2="47"/><line x1="20" y1="73" x2="100" y2="73"/>
      </g>
      <g stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round">
        <line x1="25" y1="42" x2="42" y2="25"/>
        <line x1="78" y1="52" x2="95" y2="69"/>
        <line x1="52" y1="95" x2="69" y2="78"/>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="800" font-size="14" text-anchor="middle">
        <text x="60" y="38" fill="#a78bfa">G</text>
        <text x="33" y="65" fill="#f43f5e">V</text>
        <text x="87" y="92" fill="#10b981">Z</text>
      </g>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="11" text-anchor="middle" fill="var(--muted)">
        <text x="33" y="15">2</text><text x="60" y="15">1</text><text x="87" y="15">1</text>
        <text x="12" y="37">1</text><text x="12" y="64">2</text><text x="12" y="90">1</text>
        <text x="108" y="37">2</text><text x="108" y="64">1</text><text x="108" y="90">2</text>
      </g>
    `),
    resumable: () => {
      if (loadSave()) return true;
      puzzle = Undead.generate('easy');
      values = new Array(puzzle.width * puzzle.height).fill(0);
      selected = firstSlot(puzzle);
      return false;
    },
    getInfo: tx => {
      const v = Undead.validate(puzzle, values);
      return {
        statLabel: tx.undeadStat,
        statValue: `${v.placedCount}/${v.totalSlots}`,
        errorCount: v.errorCount,
        progressDone: v.placedCount,
        progressTotal: Math.max(1, v.totalSlots),
        title: v.solved ? tx.won : tx.undeadReady,
        subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.undeadSub,
        won: v.solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = Undead.generate(diff, seed);
      values = new Array(puzzle.width * puzzle.height).fill(0);
      history = [];
      selected = firstSlot(puzzle);
      elapsed = 0;
      hintCell = -1;
      persist();
    },
    reset: () => {
      if (values.every(v => v === 0)) return;
      history.push(values.slice());
      values = new Array(puzzle.width * puzzle.height).fill(0);
      hintCell = -1;
      persist();
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      values = prev;
      hintCell = -1;
      persist();
      return true;
    },
    hint: tx => {
      const h = Undead.getHint(puzzle, values);
      if (!h) return null;
      selected = h.index;
      hintCell = h.index;
      hintTimer = performance.now() + 2600;
      return `${tx.undeadHintPlace} (${MONSTER_LABELS[h.value]})`;
    },
    onPointerDown: (x, y, button, altMode, w, h) => {
      const idx = cellAt(x, y, w, h);
      if (idx < 0 || puzzle.mirrors[idx] !== 0) return false;
      selected = idx;
      const isClear = button === 2 || (button === 0 && altMode);
      const next: Undead.Monster = isClear ? 0 : (((values[idx]! + 1) % 4) as Undead.Monster);
      if (next === values[idx]) return true;
      history.push(values.slice());
      if (history.length > 200) history.shift();
      values[idx] = next;
      hintCell = -1;
      persist();
      return true;
    },
    onDigit: (digit, _altMode) => {
      if (selected < 0 || puzzle.mirrors[selected] !== 0) return false;
      if (digit < 0 || digit > 3) return false;
      const next: Undead.Monster = digit === 0 ? 0 : (values[selected] === digit ? 0 : (digit as Undead.Monster));
      history.push(values.slice());
      if (history.length > 200) history.shift();
      values[selected] = next;
      hintCell = -1;
      persist();
      return true;
    },
    onArrow: (dr, dc) => {
      if (selected < 0) {
        selected = firstSlot(puzzle);
        return true;
      }
      let r = Math.floor(selected / puzzle.width);
      let c = selected % puzzle.width;
      for (let step = 0; step < puzzle.width * puzzle.height; step++) {
        r = (r + dr + puzzle.height) % puzzle.height;
        c = (c + dc + puzzle.width) % puzzle.width;
        const ni = r * puzzle.width + c;
        if (puzzle.mirrors[ni] === 0) {
          selected = ni;
          return true;
        }
      }
      return false;
    },
    draw: (ctx, w, h, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(w, h);
      const v = Undead.validate(puzzle, values);

      const mColors = colors.dark
        ? ['', '#c084fc', '#fb7185', '#34d399']
        : ['', '#7c3aed', '#e11d48', '#059669'];
      const mBg = colors.dark
        ? ['', 'rgba(192,132,252,0.16)', 'rgba(251,113,133,0.16)', 'rgba(52,211,153,0.16)']
        : ['', 'rgba(124,58,237,0.10)', 'rgba(225,29,72,0.10)', 'rgba(5,150,105,0.10)'];

      // Top totals legend: G / V / Z
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const items = [
        { label: 'G', cur: v.counts[0], tot: puzzle.totals[0], col: mColors[1]! },
        { label: 'V', cur: v.counts[1], tot: puzzle.totals[1], col: mColors[2]! },
        { label: 'Z', cur: v.counts[2], tot: puzzle.totals[2], col: mColors[3]! },
      ];
      items.forEach((it, k) => {
        const cx = w / 2 + (k - 1) * 92;
        const over = it.cur > it.tot;
        const done = it.cur === it.tot;
        ctx.fillStyle = over ? '#ef4444' : done ? (colors.dark ? '#34d399' : '#15803d') : it.col;
        ctx.fillText(`${it.label}: ${it.cur}/${it.tot}`, cx, 16);
      });

      // Board background
      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      for (let i = 0; i < puzzle.width * puzzle.height; i++) {
        const r = Math.floor(i / puzzle.width);
        const c = i % puzzle.width;
        const x = ox + c * cell;
        const y = oy + r * cell;
        const mir = puzzle.mirrors[i]!;

        if (mir !== 0) {
          ctx.fillStyle = colors.dark ? 'rgba(56,189,248,0.08)' : 'rgba(14,165,233,0.07)';
          ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
          ctx.strokeStyle = colors.dark ? '#38bdf8' : '#0284c7';
          ctx.lineWidth = Math.max(3, cell * 0.08);
          ctx.lineCap = 'round';
          const m = cell * 0.2;
          ctx.beginPath();
          if (mir === 1) {
            ctx.moveTo(x + m, y + cell - m);
            ctx.lineTo(x + cell - m, y + m);
          } else {
            ctx.moveTo(x + m, y + m);
            ctx.lineTo(x + cell - m, y + cell - m);
          }
          ctx.stroke();
        } else {
          const mon = values[i]!;
          if (mon > 0) {
            ctx.fillStyle = mBg[mon]!;
            ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
            ctx.fillStyle = mColors[mon]!;
            ctx.font = `800 ${Math.round(cell * 0.46)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(MONSTER_LABELS[mon]!, x + cell / 2, y + cell / 2 + 1);
          }
          if (i === selected) {
            ctx.strokeStyle = colors.accent;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
          }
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

      // Sightline perimeter numbers
      const drawClue = (val: number, cx: number, cy: number, bad: boolean, ok: boolean) => {
        ctx.fillStyle = bad
          ? '#ef4444'
          : ok
            ? (colors.dark ? '#34d399' : '#15803d')
            : colors.ink;
        ctx.font = `700 ${Math.max(12, Math.round(cell * 0.34))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(val), cx, cy);
      };

      const offset = Math.max(15, cell * 0.42);
      const badTop = new Set(v.badTop);
      const okTop = new Set(v.okTop);
      const badRight = new Set(v.badRight);
      const okRight = new Set(v.okRight);
      const badBottom = new Set(v.badBottom);
      const okBottom = new Set(v.okBottom);
      const badLeft = new Set(v.badLeft);
      const okLeft = new Set(v.okLeft);

      for (let c = 0; c < puzzle.width; c++) {
        drawClue(puzzle.top[c]!, ox + (c + 0.5) * cell, oy - offset, badTop.has(c), okTop.has(c));
        drawClue(puzzle.bottom[c]!, ox + (c + 0.5) * cell, oy + bh + offset, badBottom.has(c), okBottom.has(c));
      }
      for (let r = 0; r < puzzle.height; r++) {
        drawClue(puzzle.left[r]!, ox - offset, oy + (r + 0.5) * cell, badLeft.has(r), okLeft.has(r));
        drawClue(puzzle.right[r]!, ox + bw + offset, oy + (r + 0.5) * cell, badRight.has(r), okRight.has(r));
      }
    },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  };

  return puzzleShell.register(controller);
};

registerBundle('undead', () => [undeadGame()]);
