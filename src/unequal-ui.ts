function unequalGame(): Game {
  const storageKey = 'puzzle.unequal.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Unequal.Game.restore(savedObj.game) : null;

  let game = restored ?? new Unequal.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let selected = 0;
  let hintIdx = -1;
  let hintAt = 0;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const n = game.puzzle.size;
    const pad = 16;
    const avail = Math.min(width, height) - pad * 2;
    const gap = Math.max(12, Math.floor(avail / (n * 4.2)));
    const cell = Math.floor((avail - gap * (n - 1)) / n);
    const total = cell * n + gap * (n - 1);
    const ox = Math.floor((width - total) / 2);
    const oy = Math.floor((height - total) / 2);
    return { cell, gap, step: cell + gap, ox, oy };
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, step, ox, oy } = layout(width, height);
    const n = game.puzzle.size;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cx = ox + c * step;
        const cy = oy + r * step;
        if (x >= cx && x <= cx + cell && y >= cy && y <= cy + cell) return r * n + c;
      }
    }
    return -1;
  }

  function drawChevron(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, dir: 'left' | 'right' | 'up' | 'down', color: string) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.2, r * 0.36);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (dir === 'left') { // '<'
      ctx.moveTo(cx + r * 0.6, cy - r * 0.8);
      ctx.lineTo(cx - r * 0.6, cy);
      ctx.lineTo(cx + r * 0.6, cy + r * 0.8);
    } else if (dir === 'right') { // '>'
      ctx.moveTo(cx - r * 0.6, cy - r * 0.8);
      ctx.lineTo(cx + r * 0.6, cy);
      ctx.lineTo(cx - r * 0.6, cy + r * 0.8);
    } else if (dir === 'up') { // '^'
      ctx.moveTo(cx - r * 0.8, cy + r * 0.6);
      ctx.lineTo(cx, cy - r * 0.6);
      ctx.lineTo(cx + r * 0.8, cy + r * 0.6);
    } else { // 'v'
      ctx.moveTo(cx - r * 0.8, cy - r * 0.6);
      ctx.lineTo(cx, cy + r * 0.6);
      ctx.lineTo(cx + r * 0.8, cy - r * 0.6);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawNotes(ctx: CanvasRenderingContext2D, mask: number, n: number, x: number, y: number, cell: number, color: string) {
    if (mask === 0) return;
    const cols = n <= 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.max(9, Math.round(cell * 0.25))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let d = 1; d <= n; d++) {
      if (!(mask & (1 << d))) continue;
      const idx = d - 1;
      const cr = Math.floor(idx / cols);
      const cc = idx % cols;
      ctx.fillText(String(d), x + ((cc + 0.5) / cols) * cell, y + ((cr + 0.5) / rows) * cell);
    }
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <g fill="var(--surface)" stroke="var(--line)" stroke-width="1.8">
        <rect x="12" y="12" width="26" height="26" rx="5"/><rect x="47" y="12" width="26" height="26" rx="5"/><rect x="82" y="12" width="26" height="26" rx="5"/>
        <rect x="12" y="47" width="26" height="26" rx="5"/><rect x="47" y="47" width="26" height="26" rx="5"/><rect x="82" y="47" width="26" height="26" rx="5"/>
        <rect x="12" y="82" width="26" height="26" rx="5"/><rect x="47" y="82" width="26" height="26" rx="5"/><rect x="82" y="82" width="26" height="26" rx="5"/>
      </g>
      <g fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M40 21l4 4-4 4"/><path d="M79 21l-4 4 4 4"/><path d="M21 41l4 4 4-4"/><path d="M56 79l4-4 4 4"/>
      </g>
      <g font-size="14" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="25" y="30">3</text><text x="60" y="30" fill="var(--accent)">1</text><text x="95" y="30">2</text>
        <text x="60" y="65">3</text><text x="95" y="100">1</text>
      </g>
    `);
  }

  return puzzleShell.register({
    id: 'unequal',
    title: tx => tx.unequalTitle,
    intro: tx => tx.unequalIntro,
    rules: tx => [tx.unequalRules1, tx.unequalRules2, tx.unequalRules3],
    modeLabels: tx => [tx.unequalModeA, tx.unequalModeB],
    preview,
    resumable: () => !game.won && game.started,
    numberPad: () => game.puzzle.size,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.unequalStat,
        statValue: `${st.filledCount}/${st.totalCells}`,
        errorCount: st.errorCount,
        progressDone: st.filledCount,
        progressTotal: st.totalCells,
        title: tx.unequalReady,
        subtitle: tx.unequalSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Unequal.Game(diff, seed);
      selected = 0;
      hintIdx = -1;
    },
    reset: () => {
      game.reset();
      hintIdx = -1;
    },
    undo: () => {
      hintIdx = -1;
      return game.undo();
    },
    hint: tx => {
      const h = game.hint();
      if (!h) return null;
      selected = h.index;
      hintIdx = h.index;
      hintAt = performance.now();
      return h.fix ? tx.unequalHintFix : tx.unequalHintPlace.replace('{n}', String(h.value));
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, gap, step, ox, oy } = layout(width, height);
      const n = game.puzzle.size;
      const st = game.status;
      const selR = Math.floor(selected / n);
      const selC = selected % n;
      const selVal = game.values[selected]!;

      // Cells
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          const x = ox + c * step;
          const y = oy + r * step;
          const v = game.values[idx]!;
          const isGiven = game.puzzle.givens[idx]! > 0;

          ctx.fillStyle = st.cellError[idx]
            ? 'rgba(239, 68, 68, 0.22)'
            : idx === selected && !game.won
              ? colors.wash
              : selVal > 0 && v === selVal && !game.won
                ? (colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)')
                : (r === selR || c === selC) && !game.won
                  ? (colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)')
                  : colors.surface;
          ctx.beginPath();
          ctx.roundRect(x, y, cell, cell, 7);
          ctx.fill();

          ctx.strokeStyle = idx === selected && !game.won
            ? colors.accent
            : st.cellError[idx]
              ? '#ef4444'
              : colors.line;
          ctx.lineWidth = idx === selected && !game.won ? 2.5 : 1.5;
          ctx.stroke();

          if (v > 0) {
            ctx.fillStyle = st.cellError[idx] ? '#ef4444' : isGiven ? colors.ink : colors.accent;
            ctx.font = `${isGiven ? 800 : 600} ${Math.round(cell * 0.54)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(v), x + cell / 2, y + cell / 2 + 1);
          } else {
            drawNotes(ctx, game.notes[idx]!, n, x, y, cell, colors.muted);
          }
        }
      }

      // Inequality signs
      const signR = Math.max(4.5, gap * 0.34);
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n - 1; c++) {
          const i = r * (n - 1) + c;
          const s = game.puzzle.hSigns[i]!;
          if (s === 0) continue;
          const a = game.values[r * n + c]!;
          const b = game.values[r * n + c + 1]!;
          const err = st.hError[i]!;
          const sat = a > 0 && b > 0 && !err;
          const col = err ? '#ef4444' : sat ? colors.muted : colors.ink;
          drawChevron(ctx, ox + c * step + cell + gap / 2, oy + r * step + cell / 2, signR, s === -1 ? 'left' : 'right', col);
        }
      }
      for (let r = 0; r < n - 1; r++) {
        for (let c = 0; c < n; c++) {
          const i = r * n + c;
          const s = game.puzzle.vSigns[i]!;
          if (s === 0) continue;
          const a = game.values[r * n + c]!;
          const b = game.values[(r + 1) * n + c]!;
          const err = st.vError[i]!;
          const sat = a > 0 && b > 0 && !err;
          const col = err ? '#ef4444' : sat ? colors.muted : colors.ink;
          drawChevron(ctx, ox + c * step + cell / 2, oy + r * step + cell + gap / 2, signR, s === -1 ? 'up' : 'down', col);
        }
      }

      // Hint pulse
      if (hintIdx >= 0 && now - hintAt < 6000) {
        const hr = Math.floor(hintIdx / n);
        const hc = hintIdx % n;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3 + pulse * 2;
        ctx.beginPath();
        ctx.roundRect(ox + hc * step + 1, oy + hr * step + 1, cell - 2, cell - 2, 7);
        ctx.stroke();
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return false;
      selected = idx;
      hintIdx = -1;
      if (button === 2 && !game.won) return game.setValue(idx, 0);
      return false;
    },
    onDigit: (digit, altMode) => {
      if (game.won || selected < 0) return false;
      hintIdx = -1;
      if (digit === 0) return game.setValue(selected, 0);
      return altMode ? game.toggleNote(selected, digit) : game.setValue(selected, digit);
    },
    onArrow: (dr, dc) => {
      const n = game.puzzle.size;
      const r = (Math.floor(selected / n) + dr + n) % n;
      const c = (selected % n + dc + n) % n;
      selected = r * n + c;
      return true;
    },
    clearTransient: () => { hintIdx = -1; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('unequal', () => [unequalGame()]);
