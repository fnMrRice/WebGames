function towersGame(): Game {
  const storageKey = 'puzzle.towers.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Towers.Game.restore(savedObj.game) : null;

  let game = restored ?? new Towers.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let selected = 0;
  let hintIdx = -1;
  let hintAt = 0;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 10;
    const total = game.puzzle.size + 2;
    const cell = Math.floor(Math.min((width - pad * 2) / total, (height - pad * 2) / total));
    const full = cell * total;
    const ox = Math.floor((width - full) / 2);
    const oy = Math.floor((height - full) / 2);
    return { cell, ox, oy, gx: ox + cell, gy: oy + cell, gw: cell * game.puzzle.size };
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, gx, gy } = layout(width, height);
    const c = Math.floor((x - gx) / cell);
    const r = Math.floor((y - gy) / cell);
    if (r < 0 || r >= game.puzzle.size || c < 0 || c >= game.puzzle.size) return -1;
    return r * game.puzzle.size + c;
  }

  function drawNotes(ctx: CanvasRenderingContext2D, mask: number, n: number, x: number, y: number, cell: number, color: string) {
    if (mask === 0) return;
    const cols = n <= 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    ctx.fillStyle = color;
    ctx.font = `600 ${Math.max(9, Math.round(cell * 0.24))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let d = 1; d <= n; d++) {
      if (!(mask & (1 << d))) continue;
      const idx = d - 1;
      const cr = Math.floor(idx / cols);
      const cc = idx % cols;
      const cx = x + ((cc + 0.5) / cols) * cell;
      const cy = y + ((cr + 0.5) / rows) * cell;
      ctx.fillText(String(d), cx, cy);
    }
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <g font-size="11" font-weight="700" text-anchor="middle" fill="var(--muted)" font-family="system-ui,sans-serif">
        <text x="40" y="18">2</text><text x="60" y="18">1</text><text x="80" y="18">3</text>
        <text x="18" y="44">2</text><text x="18" y="64">3</text><text x="18" y="84">1</text>
        <text x="102" y="44">2</text><text x="102" y="84">2</text>
      </g>
      <rect x="28" y="26" width="64" height="64" rx="5" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
      <path d="M49.3 26v64M70.7 26v64M28 47.3h64M28 68.7h64" stroke="var(--line)" stroke-width="1.2"/>
      <g font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="38.7" y="42">2</text><text x="60" y="42" fill="var(--accent)">3</text><text x="81.3" y="42">1</text>
        <text x="38.7" y="63">1</text><text x="60" y="63">2</text><text x="81.3" y="63">3</text>
        <text x="38.7" y="85">3</text><text x="60" y="85">1</text><text x="81.3" y="85">2</text>
      </g>
    `);
  }

  return puzzleShell.register({
    id: 'towers',
    title: tx => tx.towersTitle,
    intro: tx => tx.towersIntro,
    rules: tx => [tx.towersRules1, tx.towersRules2, tx.towersRules3],
    modeLabels: tx => [tx.towersModeA, tx.towersModeB],
    preview,
    resumable: () => !game.won && game.started,
    numberPad: () => game.puzzle.size,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.towersStat,
        statValue: `${st.filledCount}/${st.totalCells}`,
        errorCount: st.errorCount,
        progressDone: st.filledCount,
        progressTotal: st.totalCells,
        title: tx.towersReady,
        subtitle: tx.towersSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Towers.Game(diff, seed);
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
      return h.fix ? tx.towersHintFix : tx.towersHintPlace.replace('{n}', String(h.value));
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, ox, oy, gx, gy, gw } = layout(width, height);
      const n = game.puzzle.size;
      const st = game.status;

      // Perimeter clues
      ctx.font = `700 ${Math.round(cell * 0.42)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const drawEdgeClue = (val: number, state: -1 | 0 | 1 | 2, cx: number, cy: number) => {
        if (val <= 0) return;
        ctx.fillStyle = state === 2 ? '#ef4444' : state === 1 ? colors.muted : colors.ink;
        ctx.globalAlpha = state === 1 ? 0.45 : 1;
        ctx.fillText(String(val), cx, cy);
      };
      for (let i = 0; i < n; i++) {
        drawEdgeClue(game.puzzle.top[i]!, st.topState[i]!, gx + (i + 0.5) * cell, oy + cell * 0.52);
        drawEdgeClue(game.puzzle.bottom[i]!, st.bottomState[i]!, gx + (i + 0.5) * cell, gy + gw + cell * 0.48);
        drawEdgeClue(game.puzzle.left[i]!, st.leftState[i]!, ox + cell * 0.52, gy + (i + 0.5) * cell);
        drawEdgeClue(game.puzzle.right[i]!, st.rightState[i]!, gx + gw + cell * 0.48, gy + (i + 0.5) * cell);
      }
      ctx.globalAlpha = 1;

      // Grid background
      ctx.fillStyle = colors.surface;
      ctx.fillRect(gx, gy, gw, gw);

      const selR = Math.floor(selected / n);
      const selC = selected % n;
      const selVal = game.values[selected]!;

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          const x = gx + c * cell;
          const y = gy + r * cell;
          const v = game.values[idx]!;
          const isGiven = game.puzzle.givens[idx]! > 0;

          if (idx === selected && !game.won) {
            ctx.fillStyle = colors.wash;
            ctx.fillRect(x, y, cell, cell);
          } else if ((r === selR || c === selC) && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)';
            ctx.fillRect(x, y, cell, cell);
          } else if (selVal > 0 && v === selVal && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y, cell, cell);
          }

          if (st.cellError[idx]) {
            ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
            ctx.fillRect(x, y, cell, cell);
          }

          if (v > 0) {
            ctx.fillStyle = st.cellError[idx] ? '#ef4444' : isGiven ? colors.ink : colors.accent;
            ctx.font = `${isGiven ? 800 : 600} ${Math.round(cell * 0.52)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(v), x + cell / 2, y + cell / 2 + 1);
          } else {
            drawNotes(ctx, game.notes[idx]!, n, x, y, cell, colors.muted);
          }
        }
      }

      // Grid lines
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 1; i < n; i++) {
        ctx.moveTo(gx, gy + i * cell + 0.5);
        ctx.lineTo(gx + gw, gy + i * cell + 0.5);
        ctx.moveTo(gx + i * cell + 0.5, gy);
        ctx.lineTo(gx + i * cell + 0.5, gy + gw);
      }
      ctx.stroke();

      // Selected outline
      if (!game.won && selected >= 0) {
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(gx + selC * cell + 1.5, gy + selR * cell + 1.5, cell - 3, cell - 3);
      }

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(gx, gy, gw, gw);

      // Hint pulse
      if (hintIdx >= 0 && now - hintAt < 6000) {
        const hr = Math.floor(hintIdx / n);
        const hc = hintIdx % n;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 170);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3 + pulse * 2;
        ctx.strokeRect(gx + hc * cell + 2, gy + hr * cell + 2, cell - 4, cell - 4);
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return false;
      selected = idx;
      hintIdx = -1;
      if (button === 2 && !game.won) {
        return game.setValue(idx, 0);
      }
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

registerBundle('towers', () => [towersGame()]);
