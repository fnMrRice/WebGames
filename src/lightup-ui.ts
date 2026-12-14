function lightupGame(): Game {
  const storageKey = 'puzzle.lightup.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? LightUp.Game.restore(savedObj.game) : null;

  let game = restored ?? new LightUp.Game('easy');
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
    const cell = Math.floor(Math.min((width - pad * 2) / game.puzzle.width, (height - pad * 2) / game.puzzle.height));
    const bw = cell * game.puzzle.width;
    const bh = cell * game.puzzle.height;
    const ox = Math.floor((width - bw) / 2);
    const oy = Math.floor((height - bh) / 2);
    return { cell, bw, bh, ox, oy };
  }

  function hitCell(x: number, y: number, width: number, height: number): number {
    const { cell, ox, oy } = layout(width, height);
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= game.puzzle.height || c < 0 || c >= game.puzzle.width) return -1;
    return r * game.puzzle.width + c;
  }

  function drawBulb(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, conflict: boolean, dark: boolean) {
    ctx.save();
    // Glow halo
    const grad = ctx.createRadialGradient(cx, cy - r * 0.08, r * 0.1, cx, cy, r * 1.15);
    if (conflict) {
      grad.addColorStop(0, 'rgba(239, 68, 68, 0.55)');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    } else {
      grad.addColorStop(0, dark ? 'rgba(250, 204, 21, 0.45)' : 'rgba(245, 158, 11, 0.42)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Bulb glass
    ctx.fillStyle = conflict ? '#ef4444' : '#f5b82e';
    ctx.strokeStyle = conflict ? '#991b1b' : '#b45309';
    ctx.lineWidth = Math.max(1.5, r * 0.11);
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.1, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Highlight glint
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.18, cy - r * 0.28, r * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Socket base
    ctx.fillStyle = dark ? '#94a3b8' : '#475569';
    const bw = r * 0.46;
    const bh = r * 0.22;
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, cy + r * 0.42, bw, bh, 2);
    ctx.fill();
    ctx.restore();
  }

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="30" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="60" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="90" y="0" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="0" y="30" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="0" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="60" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="90" y="60" width="30" height="30" fill="rgba(245,184,46,0.28)"/>
      <rect x="30" y="30" width="30" height="30" fill="#25323d"/>
      <rect x="90" y="90" width="30" height="30" fill="#25323d"/>
      <text x="45" y="51" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">2</text>
      <text x="105" y="111" text-anchor="middle" font-size="18" font-weight="700" fill="#f8fafc">1</text>
      <circle cx="15" cy="15" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
      <circle cx="75" cy="75" r="8.5" fill="#f5b82e" stroke="#b45309" stroke-width="1.6"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.4"/>
    `);
  }

  return puzzleShell.register({
    id: 'lightup',
    title: tx => tx.lightupTitle,
    intro: tx => tx.lightupIntro,
    rules: tx => [tx.lightupRules1, tx.lightupRules2, tx.lightupRules3],
    modeLabels: tx => [tx.lightupModeA, tx.lightupModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.lightupStat,
        statValue: `${st.litCount}/${st.whiteCount}`,
        errorCount: st.errorCount,
        progressDone: st.litCount,
        progressTotal: st.whiteCount,
        title: tx.lightupReady,
        subtitle: tx.lightupSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new LightUp.Game(diff, seed);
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
      return h.action === 'remove'
        ? tx.lightupHintRemove
        : h.action === 'place'
          ? tx.lightupHintPlace
          : tx.lightupHintMark;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const st = game.status;
      const { width: w, height: h, cells } = game.puzzle;

      // Board background
      ctx.fillStyle = colors.dark ? colors.key : colors.surface;
      ctx.beginPath();
      ctx.roundRect(ox, oy, bw, bh, 8);
      ctx.fill();

      const litFill = colors.dark ? 'rgba(250, 204, 21, 0.26)' : 'rgba(251, 191, 36, 0.30)';
      const wallFill = colors.dark ? '#0d131a' : '#26323d';
      const wallTextDefault = '#f8fafc';
      const wallTextOk = colors.dark ? 'rgba(134, 239, 172, 0.52)' : '#4ade80';
      const wallTextErr = '#f87171';

      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const idx = r * w + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const def = cells[idx]!;

          if (def !== -2) {
            ctx.fillStyle = wallFill;
            ctx.fillRect(x, y, cell, cell);
            if (def >= 0) {
              const ws = st.wallState[idx]!;
              ctx.fillStyle = ws === 2 ? wallTextErr : ws === 1 ? wallTextOk : wallTextDefault;
              ctx.font = `700 ${Math.round(cell * 0.52)}px system-ui, sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(def), x + cell / 2, y + cell / 2 + 1);
            }
            continue;
          }

          if (st.lit[idx]) {
            ctx.fillStyle = litFill;
            ctx.fillRect(x, y, cell, cell);
          }

          if (idx === hoverIdx && !game.won) {
            ctx.fillStyle = colors.dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y, cell, cell);
          }

          const mark = game.marks[idx]!;
          if (mark === 1) {
            drawBulb(ctx, x + cell / 2, y + cell / 2, cell * 0.38, st.bulbConflict[idx]!, colors.dark);
          } else if (mark === 2) {
            ctx.fillStyle = colors.muted;
            ctx.beginPath();
            ctx.arc(x + cell / 2, y + cell / 2, Math.max(2.5, cell * 0.1), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Grid lines
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let r = 0; r <= h; r++) {
        const y = oy + r * cell + 0.5;
        ctx.moveTo(ox, y);
        ctx.lineTo(ox + bw, y);
      }
      for (let c = 0; c <= w; c++) {
        const x = ox + c * cell + 0.5;
        ctx.moveTo(x, oy);
        ctx.lineTo(x, oy + bh);
      }
      ctx.stroke();

      // Outer border
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, bw, bh);

      // Hint pulse
      if (hintIdx >= 0 && now - hintAt < 6000) {
        const hr = Math.floor(hintIdx / w);
        const hc = hintIdx % w;
        const pulse = 0.5 + 0.5 * Math.sin((now - hintAt) / 180);
        ctx.save();
        ctx.strokeStyle = colors.accent;
        ctx.lineWidth = 3 + pulse * 1.5;
        ctx.strokeRect(ox + hc * cell + 2, oy + hr * cell + 2, cell - 4, cell - 4);
        ctx.restore();
      }
    },
    onPointerDown: (x, y, button, altMode, width, height) => {
      if (game.won) return false;
      const idx = hitCell(x, y, width, height);
      if (idx < 0 || game.puzzle.cells[idx] !== -2) return false;
      hintIdx = -1;
      const useCross = button === 2 || altMode;
      return useCross ? game.toggleCross(idx) : game.toggleBulb(idx);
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

registerBundle('lightup', () => [lightupGame()]);
