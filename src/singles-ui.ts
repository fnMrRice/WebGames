function singlesGame(): Game {
  const storageKey = 'puzzle.singles.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Singles.Game.restore(savedObj.game) : null;

  let game = restored ?? new Singles.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverIdx = -1;
  let hintIdx = -1;
  let hintAt = 0;

  function persist() {
    save(storageKey, { game: game.toJSON(), elapsed });
  }

  function layout(width: number, height: number) {
    const pad = 12;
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

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="30" height="30" fill="#25323d"/><rect x="60" y="30" width="30" height="30" fill="#25323d"/>
      <rect x="30" y="90" width="30" height="30" fill="#25323d"/><rect x="90" y="60" width="30" height="30" fill="#25323d"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.2"/>
      <circle cx="45" cy="15" r="10" fill="none" stroke="var(--accent)" stroke-width="2"/>
      <circle cx="15" cy="45" r="10" fill="none" stroke="var(--accent)" stroke-width="2"/>
      <g font-size="15" font-weight="700" text-anchor="middle" fill="var(--ink)" font-family="system-ui,sans-serif">
        <text x="45" y="21">2</text><text x="75" y="21">3</text><text x="105" y="21">1</text>
        <text x="15" y="51">3</text><text x="45" y="51">1</text><text x="105" y="51">4</text>
        <text x="15" y="81">1</text><text x="45" y="81">4</text><text x="75" y="81">2</text>
        <text x="15" y="111">4</text><text x="75" y="111">1</text><text x="105" y="111">2</text>
      </g>
    `);
  }

  return puzzleShell.register({
    id: 'singles',
    title: tx => tx.singlesTitle,
    intro: tx => tx.singlesIntro,
    rules: tx => [tx.singlesRules1, tx.singlesRules2, tx.singlesRules3],
    modeLabels: tx => [tx.singlesModeA, tx.singlesModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      const noDups = st.dupError.every(v => !v);
      const subtitle = noDups && st.errorCount === 0 && !st.whiteConnected
        ? tx.singlesDisconnected
        : tx.singlesSub;
      return {
        statLabel: tx.singlesStat,
        statValue: `${st.shadedCount}/${st.targetShaded}`,
        errorCount: st.errorCount,
        progressDone: Math.min(st.shadedCount, st.targetShaded),
        progressTotal: st.targetShaded,
        title: tx.singlesReady,
        subtitle,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Singles.Game(diff, seed);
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
      hintIdx = h.index;
      hintAt = performance.now();
      return h.action === 'shade' ? tx.singlesHintShade : tx.singlesHintKeep;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, ox, oy } = layout(width, height);
      const n = game.puzzle.size;
      const st = game.status;

      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.fillRect(ox, oy, bw, bw);

      const shadeFill = colors.dark ? '#0d131a' : '#25323d';

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const idx = r * n + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const m = game.marks[idx]!;
          const num = game.puzzle.numbers[idx]!;

          if (m === 1) {
            ctx.fillStyle = st.adjError[idx] ? '#991b1b' : shadeFill;
            ctx.fillRect(x, y, cell, cell);
          } else if (idx === hoverIdx && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y, cell, cell);
          }

          if (m === 2) {
            ctx.strokeStyle = colors.accent;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(x + cell / 2, y + cell / 2, cell * 0.36, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.font = `700 ${Math.round(cell * 0.48)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          if (m === 1) {
            ctx.fillStyle = st.adjError[idx] ? '#fecaca' : 'rgba(248,250,252,0.28)';
          } else {
            ctx.fillStyle = st.dupError[idx] ? colors.ink : colors.accent;
          }
          ctx.fillText(String(num), x + cell / 2, y + cell / 2 + 1);
        }
      }

      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        ctx.moveTo(ox, oy + i * cell + 0.5);
        ctx.lineTo(ox + bw, oy + i * cell + 0.5);
        ctx.moveTo(ox + i * cell + 0.5, oy);
        ctx.lineTo(ox + i * cell + 0.5, oy + bw);
      }
      ctx.stroke();

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(ox, oy, bw, bw);

      if (hintIdx >= 0 && now - hintAt < 6000) {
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
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      const idx = hitCell(x, y, width, height);
      if (idx < 0) return false;
      hintIdx = -1;
      const useCircle = button === 2 || altMode;
      return useCircle ? game.toggleCircle(idx) : game.toggleShade(idx);
    },
    onPointerMove: (x, y, _buttons, _altMode, width, height) => {
      hoverIdx = hitCell(x, y, width, height);
      return false;
    },
    onPointerLeave: () => { hoverIdx = -1; },
    clearTransient: () => { hoverIdx = -1; hintIdx = -1; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('singles', () => [singlesGame()]);
