function calcudokuGame(): Game {
  const storageKey = 'puzzle.calcudoku.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Calcudoku.Game.restore(savedObj.game) : null;

  let game = restored ?? new Calcudoku.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let selected = 0;
  let hintIdx = -1;
  let hintAt = 0;

  function layout(width: number, height: number) {
    const pad = 14;
    const n = game.puzzle.size;
    const cell = Math.floor((Math.min(width, height) - pad * 2) / n);
    const bw = cell * n;
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bw) / 2);
    return { cell, bw, ox, oy };
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, ox, oy } = layout(width, height);
    const n = game.puzzle.size;
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= n || c < 0 || c >= n) return -1;
    return r * n + c;
  }

  function drawNotes(ctx: CanvasRenderingContext2D, mask: number, n: number, x: number, y: number, cell: number, color: string) {
    if (mask === 0) return;
    const cols = n <= 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.max(9, Math.round(cell * 0.2))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const topOff = cell * 0.26;
    const usableH = cell - topOff - 4;
    for (let d = 1; d <= n; d++) {
      if (!(mask & (1 << d))) continue;
      const idx = d - 1;
      const cr = Math.floor(idx / cols);
      const cc = idx % cols;
      ctx.fillText(String(d), x + ((cc + 0.5) / cols) * cell, y + topOff + ((cr + 0.5) / rows) * usableH);
    }
  }

  function preview(): HTMLElement {
    return svgPreviewById('calcudoku');
  }

  const status = puzzleShell.boardStatus(() => game.status);

  return puzzleShell.register({
    status,
    id: 'calcudoku',
    title: tx => tx.calcudokuTitle,
    intro: tx => tx.calcudokuIntro,
    rules: tx => [tx.calcudokuRules1, tx.calcudokuRules2, tx.calcudokuRules3],
    modeLabels: tx => [tx.calcudokuModeA, tx.calcudokuModeB],
    preview,
    resumable: () => !game.won && (game.values.some(Boolean) || game.notes.some(Boolean)),
    numberPad: () => game.puzzle.size,
    getInfo: tx => {
      const st = status();
      return {
        statLabel: tx.calcudokuStat,
        statValue: `${st.filledCount}/${st.totalCells}`,
        errorCount: st.errorCount,
        progressDone: st.filledCount,
        progressTotal: st.totalCells,
        title: tx.calcudokuReady,
        subtitle: tx.calcudokuSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Calcudoku.Game(diff, seed);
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
    hint: () => {
      const h = game.hint();
      if (!h) return null;
      selected = h.index;
      hintIdx = h.index;
      hintAt = performance.now();
      return h.reason;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, ox, oy } = layout(width, height);
      const n = game.puzzle.size;
      const st = status();
      const selR = Math.floor(selected / n);
      const selC = selected % n;
      const selVal = game.values[selected]!;

      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bw);

      // Cell backgrounds & numbers
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const cageId = game.puzzle.cellCage[idx]!;
          const cageErr = st.cageState[cageId] === 2;
          const v = game.values[idx]!;

          if (cageErr || st.cellError[idx]) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
            ctx.fillRect(x, y, cell, cell);
          } else if (idx === selected && !game.won) {
            ctx.fillStyle = colors.wash;
            ctx.fillRect(x, y, cell, cell);
          } else if (selVal > 0 && v === selVal && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y, cell, cell);
          } else if ((r === selR || c === selC) && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)';
            ctx.fillRect(x, y, cell, cell);
          }

          if (v > 0) {
            ctx.fillStyle = st.cellError[idx] || cageErr ? '#ef4444' : colors.accent;
            ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(v), x + cell / 2, y + cell * 0.58);
          } else {
            drawNotes(ctx, game.notes[idx]!, n, x, y, cell, colors.muted);
          }
        }
      }

      // Thin internal grid lines
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < n; i++) {
        ctx.moveTo(ox, oy + i * cell + 0.5);
        ctx.lineTo(ox + bw, oy + i * cell + 0.5);
        ctx.moveTo(ox + i * cell + 0.5, oy);
        ctx.lineTo(ox + i * cell + 0.5, oy + bw);
      }
      ctx.stroke();

      // Bold cage borders
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const id = game.puzzle.cellCage[r * n + c]!;
          const x = ox + c * cell;
          const y = oy + r * cell;
          if (c + 1 < n && game.puzzle.cellCage[r * n + c + 1] !== id) {
            ctx.moveTo(x + cell, y);
            ctx.lineTo(x + cell, y + cell);
          }
          if (r + 1 < n && game.puzzle.cellCage[(r + 1) * n + c] !== id) {
            ctx.moveTo(x, y + cell);
            ctx.lineTo(x + cell, y + cell);
          }
        }
      }
      ctx.stroke();
      ctx.strokeRect(ox, oy, bw, bw);

      // Cage target labels
      ctx.font = `700 ${Math.max(10, Math.round(cell * 0.22))}px system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (const cage of game.puzzle.cages) {
        const first = cage.cells[0]!;
        const r = Math.floor(first / n);
        const c = first % n;
        const cst = st.cageState[cage.id]!;
        ctx.fillStyle = cst === 2 ? '#ef4444' : cst === 1 ? colors.muted : colors.ink;
        ctx.globalAlpha = cst === 1 ? 0.5 : 1;
        ctx.fillText(Calcudoku.cageLabel(cage), ox + c * cell + 5, oy + r * cell + 4);
      }
      ctx.globalAlpha = 1;

      // Selected outline
      if (!game.won && selected >= 0) {
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(ox + selC * cell + 2, oy + selR * cell + 2, cell - 4, cell - 4);
      }

      // Hint pulse
      if (hintIdx >= 0 && puzzleShell.pulse(now, hintAt)) {
        const hr = Math.floor(hintIdx / n);
        const hc = hintIdx % n;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3 + pulse * 2;
        ctx.strokeRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4);
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return 'none';
      selected = idx;
      if (button === 2 && game.setValue(idx, 0)) {
        hintIdx = -1;
        return 'move';
      }
      return 'select';
    },
    onDigit: (digit, altMode) => {
      if (game.won || selected < 0) return 'none';
      hintIdx = -1;
      if (digit === 0) return puzzleShell.move(game.setValue(selected, 0));
      return puzzleShell.move(altMode ? game.toggleNote(selected, digit) : game.setValue(selected, digit));
    },
    onArrow: (dr, dc) => {
      const n = game.puzzle.size;
      const r = (Math.floor(selected / n) + dr + n) % n;
      const c = (selected % n + dc + n) % n;
      selected = r * n + c;
      return 'select';
    },
    clearTransient: () => { hintIdx = -1; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    storageKey,
    snapshot: () => ({ game: game.toJSON() }),
  });
}

registerBundle('calcudoku', () => [calcudokuGame()]);
