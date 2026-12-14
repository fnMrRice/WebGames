function mosaicGame(): Game {
  const storageKey = 'puzzle.mosaic.v1';
  const saved = read(storageKey);
  const savedObj = isObject(saved) ? saved : null;
  const restored = savedObj ? Mosaic.Game.restore(savedObj.game) : null;

  let game = restored ?? new Mosaic.Game('easy');
  let elapsed = restored && savedObj && typeof savedObj.elapsed === 'number' && Number.isFinite(savedObj.elapsed)
    ? Math.max(0, savedObj.elapsed) : 0;
  let hoverIdx = -1;
  let hintIdx = -1;
  let hintAt = 0;
  let dragMark: Mosaic.Mark | null = null;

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

  function preview(): HTMLElement {
    return puzzleShell.svgPreview(`
      <rect x="0" y="0" width="30" height="30" fill="#25323d"/><rect x="30" y="0" width="30" height="30" fill="#25323d"/>
      <rect x="0" y="30" width="30" height="30" fill="#25323d"/><rect x="60" y="30" width="30" height="30" fill="#25323d"/>
      <rect x="30" y="60" width="30" height="30" fill="#25323d"/><rect x="60" y="60" width="30" height="30" fill="#25323d"/>
      <rect x="90" y="60" width="30" height="30" fill="#25323d"/><rect x="60" y="90" width="30" height="30" fill="#25323d"/>
      <path d="M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120" stroke="var(--line)" stroke-width="1.2"/>
      <g font-size="16" font-weight="700" text-anchor="middle" font-family="system-ui,sans-serif">
        <text x="15" y="21" fill="#f8fafc">3</text><text x="45" y="51" fill="var(--ink)">5</text>
        <text x="75" y="81" fill="#f8fafc">5</text><text x="105" y="21" fill="var(--ink)">1</text>
        <text x="15" y="111" fill="var(--ink)">1</text>
      </g>
    `);
  }

  return puzzleShell.register({
    id: 'mosaic',
    title: tx => tx.mosaicTitle,
    intro: tx => tx.mosaicIntro,
    rules: tx => [tx.mosaicRules1, tx.mosaicRules2, tx.mosaicRules3],
    modeLabels: tx => [tx.mosaicModeA, tx.mosaicModeB],
    preview,
    resumable: () => !game.won && game.started,
    getInfo: tx => {
      const st = game.status;
      return {
        statLabel: tx.mosaicStat,
        statValue: `${st.satisfiedClues}/${st.totalClues}`,
        errorCount: st.errorCount,
        progressDone: st.satisfiedClues,
        progressTotal: st.totalClues,
        title: tx.mosaicReady,
        subtitle: tx.mosaicSub,
        won: game.won,
        canUndo: game.canUndo,
        difficulty: game.puzzle.difficulty,
        seed: game.puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      game = new Mosaic.Game(diff, seed);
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
      return h.mark === 1 ? tx.mosaicHintDark : tx.mosaicHintLight;
    },
    draw: (ctx, width, height, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(width, height);
      const { width: w, height: h, clues } = game.puzzle;
      const st = game.status;

      const unkFill = colors.dark ? '#334155' : '#cfd8e3';
      const darkFill = colors.dark ? '#0f172a' : '#25323d';
      const lightFill = colors.dark ? '#e2e8f0' : '#ffffff';

      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          const idx = r * w + c;
          const x = ox + c * cell;
          const y = oy + r * cell;
          const m = game.marks[idx]!;
          ctx.fillStyle = m === 1 ? darkFill : m === 2 ? lightFill : unkFill;
          ctx.fillRect(x, y, cell, cell);

          if (idx === hoverIdx && !game.won) {
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            ctx.fillRect(x, y, cell, cell);
          }

          const clue = clues[idx]!;
          if (clue >= 0) {
            const cs = st.clueState[idx]!;
            ctx.fillStyle = cs === 2
              ? '#ef4444'
              : m === 1
                ? (cs === 1 ? 'rgba(248,250,252,0.42)' : '#f8fafc')
                : (cs === 1 ? 'rgba(30,41,59,0.4)' : '#1e293b');
            ctx.font = `700 ${Math.round(cell * 0.5)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(clue), x + cell / 2, y + cell / 2 + 1);
          }
        }
      }

      // Grid lines
      ctx.strokeStyle = colors.dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let r = 0; r <= h; r++) {
        ctx.moveTo(ox, oy + r * cell + 0.5);
        ctx.lineTo(ox + bw, oy + r * cell + 0.5);
      }
      for (let c = 0; c <= w; c++) {
        ctx.moveTo(ox + c * cell + 0.5, oy);
        ctx.lineTo(ox + c * cell + 0.5, oy + bh);
      }
      ctx.stroke();

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(ox, oy, bw, bh);

      if (hintIdx >= 0 && now - hintAt < 6000) {
        const hr = Math.floor(hintIdx / w);
        const hc = hintIdx % w;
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
      const target: Mosaic.Mark = button === 2 || altMode ? 2 : 1;
      const next: Mosaic.Mark = game.marks[idx] === target ? 0 : target;
      dragMark = next;
      return game.setMark(idx, next);
    },
    onPointerMove: (x, y, buttons, _altMode, width, height) => {
      const idx = hitCell(x, y, width, height);
      hoverIdx = idx;
      if (dragMark !== null && buttons !== 0 && !game.won && idx >= 0) {
        return game.setMark(idx, dragMark);
      }
      return false;
    },
    onPointerUp: () => { dragMark = null; return false; },
    onPointerLeave: () => { hoverIdx = -1; dragMark = null; },
    clearTransient: () => { hoverIdx = -1; hintIdx = -1; dragMark = null; },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  });
}

registerBundle('mosaic', () => [mosaicGame()]);
