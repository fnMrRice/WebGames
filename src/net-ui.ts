function netGame(): Game {
  const storageKey = 'puzzle.net.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Net.Game.restore(savedObj.game) : null;

  let game = restored ?? new Net.Game('easy');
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
      <path d="M40 0v120M80 0v120M0 40h120M0 80h120" stroke="var(--line)" stroke-width="1"/>
      <g stroke="var(--accent)" stroke-width="6" stroke-linecap="round" fill="none">
        <path d="M60 20v80M20 60h80M20 20v40M100 60v40"/>
      </g>
      <circle cx="60" cy="60" r="10" fill="#f5b82e" stroke="#b45309" stroke-width="2"/>
      <circle cx="20" cy="20" r="6" fill="var(--accent)"/>
      <circle cx="60" cy="20" r="6" fill="var(--accent)"/>
      <circle cx="60" cy="100" r="6" fill="var(--accent)"/>
      <circle cx="100" cy="100" r="6" fill="var(--accent)"/>
    `);
  }

  return puzzleShell.register({
    id: 'net',
    title: tx => tx.netTitle,
    intro: tx => tx.netIntro,
    rules: tx => [tx.netRules1, tx.netRules2, tx.netRules3],
    modeLabels: tx => [tx.netModeA, tx.netModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.netStat,
        statValue: `${st.poweredCount}/${st.totalCells}`,
        errorCount: st.hasLoop ? 1 : 0,
        progressDone: st.poweredCount,
        progressTotal: st.totalCells,
        title: tx.netReady,
        subtitle: tx.netSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Net.Game(diff, seed);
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
      return tx.netHintRotate;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, ox, oy } = layout(width, height);
      const n = game.puzzle.size;
      const st = game.status;

      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.fillRect(ox, oy, bw, bw);

      const pipeW = Math.max(4, Math.round(cell * 0.16));
      const litColor = game.won ? '#10b981' : st.hasLoop ? '#f59e0b' : colors.accent;
      const offColor = colors.dark ? '#526375' : '#94a3b8';

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const i = r * n + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const cx = x + cell / 2;
          const cy = y + cell / 2;
          const m = game.masks[i]!;
          const lit = st.powered[i]!;

          if (i === hoverIdx && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.045)';
            ctx.fillRect(x, y, cell, cell);
          }

          // Pipes
          ctx.strokeStyle = lit ? litColor : offColor;
          ctx.lineWidth = pipeW;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (m & Net.UP) { ctx.moveTo(cx, cy); ctx.lineTo(cx, y); }
          if (m & Net.RIGHT) { ctx.moveTo(cx, cy); ctx.lineTo(x + cell, cy); }
          if (m & Net.DOWN) { ctx.moveTo(cx, cy); ctx.lineTo(cx, y + cell); }
          if (m & Net.LEFT) { ctx.moveTo(cx, cy); ctx.lineTo(x, cy); }
          ctx.stroke();

          // Hub or terminal node
          const bits = ((m & 1) ? 1 : 0) + ((m & 2) ? 1 : 0) + ((m & 4) ? 1 : 0) + ((m & 8) ? 1 : 0);
          if (i === game.puzzle.root) {
            ctx.fillStyle = '#f5b82e';
            ctx.strokeStyle = '#b45309';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(6, cell * 0.22), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (bits === 1) {
            ctx.fillStyle = lit ? litColor : colors.surface;
            ctx.strokeStyle = lit ? litColor : offColor;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(cx, cy, Math.max(4.5, cell * 0.16), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
      }

      // Grid lines
      ctx.strokeStyle = colors.line;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 1; i < n; i++) {
        ctx.moveTo(ox, oy + i * cell + 0.5);
        ctx.lineTo(ox + bw, oy + i * cell + 0.5);
        ctx.moveTo(ox + i * cell + 0.5, oy);
        ctx.lineTo(ox + i * cell + 0.5, oy + bw);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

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
      const ccw = button === 2 || altMode;
      return game.rotate(idx, ccw ? -1 : 1);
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

registerBundle('net', () => [netGame()]);
