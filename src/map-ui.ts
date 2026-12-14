const mapGame = (): Game => {
  const SAVE_KEY = 'puzzle.map.v1';

  const PALETTE_LIGHT = ['', '#ef4444', '#f59e0b', '#10b981', '#3b82f6'];
  const PALETTE_DARK = ['', '#dc2626', '#d97706', '#059669', '#2563eb'];

  let puzzle: MapPuzzle.MapData = MapPuzzle.generate('easy');
  let regionColors: number[] = puzzle.givens.slice();
  let history: number[][] = [];
  let selected = -1;
  let elapsed = 0;
  let hintRegion = -1;
  let hintTimer = 0;

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.colors) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = MapPuzzle.generate(diff, raw.seed);
    if (raw.colors.length !== p.regionCount) return false;
    puzzle = p;
    regionColors = raw.colors.map((v, i) => (p.givens[i]! > 0 ? p.givens[i]! : (typeof v === 'number' && v >= 0 && v <= 4 ? v : 0)));
    history = [];
    selected = regionColors.findIndex(c => c === 0);
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintRegion = -1;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, colors: regionColors, elapsed });
  }

  function regionAt(x: number, y: number, w: number, h: number): number {
    const pad = 16;
    const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
    const ox = Math.floor((w - cell * puzzle.width) / 2);
    const oy = Math.floor((h - cell * puzzle.height) / 2);
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    if (r < 0 || r >= puzzle.height || c < 0 || c >= puzzle.width) return -1;
    return puzzle.cellRegion[r * puzzle.width + c]!;
  }

  const controller: PuzzleController = {
    id: 'map',
    title: tx => tx.mapTitle,
    intro: tx => tx.mapIntro,
    rules: tx => [tx.mapRules1, tx.mapRules2, tx.mapRules3],
    modeLabels: tx => [tx.mapModeA, tx.mapModeB],
    numberPad: () => 4,
    preview: () => puzzleShell.svgPreview(`
      <rect x="8" y="8" width="52" height="44" rx="4" fill="#ef4444" opacity="0.82"/>
      <rect x="60" y="8" width="52" height="60" rx="4" fill="#3b82f6" opacity="0.82"/>
      <rect x="8" y="52" width="52" height="60" rx="4" fill="#10b981" opacity="0.82"/>
      <rect x="60" y="68" width="52" height="44" rx="4" fill="#f59e0b" opacity="0.85"/>
      <path d="M60 8v104M8 52h52M60 68h52" stroke="var(--ink)" stroke-width="2.6"/>
      <rect x="8" y="8" width="104" height="104" rx="6" fill="none" stroke="var(--ink)" stroke-width="2.6"/>
      <circle cx="34" cy="30" r="4" fill="#ffffff"/>
      <circle cx="86" cy="90" r="4" fill="#ffffff"/>
    `),
    resumable: () => {
      if (loadSave()) return true;
      puzzle = MapPuzzle.generate('easy');
      regionColors = puzzle.givens.slice();
      selected = regionColors.findIndex(c => c === 0);
      return false;
    },
    getInfo: tx => {
      const v = MapPuzzle.validate(puzzle, regionColors);
      return {
        statLabel: tx.mapStat,
        statValue: `${v.coloredCount}/${v.totalRegions}`,
        errorCount: v.errorCount,
        progressDone: v.coloredCount,
        progressTotal: v.totalRegions,
        title: v.solved ? tx.won : tx.mapReady,
        subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.mapSub,
        won: v.solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = MapPuzzle.generate(diff, seed);
      regionColors = puzzle.givens.slice();
      history = [];
      selected = regionColors.findIndex(c => c === 0);
      elapsed = 0;
      hintRegion = -1;
      persist();
    },
    reset: () => {
      history.push(regionColors.slice());
      regionColors = puzzle.givens.slice();
      hintRegion = -1;
      persist();
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      regionColors = prev;
      hintRegion = -1;
      persist();
      return true;
    },
    hint: tx => {
      const h = MapPuzzle.getHint(puzzle, regionColors);
      if (!h) return null;
      selected = h.region;
      hintRegion = h.region;
      hintTimer = performance.now() + 2600;
      return tx.mapHintPaint.replace('{n}', String(h.color));
    },
    onPointerDown: (x, y, button, altMode, w, h) => {
      const rid = regionAt(x, y, w, h);
      if (rid < 0) return false;
      selected = rid;
      if (puzzle.givens[rid]! > 0) return true;
      const isClear = button === 2 || (button === 0 && altMode);
      const next = isClear ? 0 : ((regionColors[rid]! + 1) % 5);
      if (next === regionColors[rid]) return true;
      history.push(regionColors.slice());
      if (history.length > 200) history.shift();
      regionColors[rid] = next;
      hintRegion = -1;
      persist();
      return true;
    },
    onDigit: (digit, _altMode) => {
      if (selected < 0 || puzzle.givens[selected]! > 0) return false;
      if (digit < 0 || digit > 4) return false;
      const next = digit === 0 ? 0 : (regionColors[selected] === digit ? 0 : digit);
      history.push(regionColors.slice());
      if (history.length > 200) history.shift();
      regionColors[selected] = next;
      hintRegion = -1;
      persist();
      return true;
    },
    draw: (ctx, w, h, colors, now) => {
      const pad = 16;
      const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
      const bw = cell * puzzle.width;
      const bh = cell * puzzle.height;
      const ox = Math.floor((w - bw) / 2);
      const oy = Math.floor((h - bh) / 2);

      const v = MapPuzzle.validate(puzzle, regionColors);
      const badSet = new Set(v.badRegions);
      const pal = colors.dark ? PALETTE_DARK : PALETTE_LIGHT;

      for (let r = 0; r < puzzle.height; r++) {
        for (let c = 0; c < puzzle.width; c++) {
          const rid = puzzle.cellRegion[r * puzzle.width + c]!;
          const colIdx = regionColors[rid]!;
          const x = ox + c * cell;
          const y = oy + r * cell;

          ctx.fillStyle = colIdx > 0 ? pal[colIdx]! : colors.surface;
          ctx.fillRect(x, y, cell + 0.5, cell + 0.5);

          if (rid === selected) {
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            ctx.fillRect(x, y, cell, cell);
          }
          if (rid === hintRegion && now < hintTimer) {
            ctx.fillStyle = 'rgba(245,158,11,0.38)';
            ctx.fillRect(x, y, cell, cell);
          }
        }
      }

      // Draw bold region borders
      ctx.strokeStyle = colors.dark ? '#0f172a' : '#1e293b';
      ctx.lineWidth = 2.4;
      for (let r = 0; r < puzzle.height; r++) {
        for (let c = 0; c < puzzle.width; c++) {
          const a = puzzle.cellRegion[r * puzzle.width + c]!;
          const x = ox + c * cell;
          const y = oy + r * cell;
          if (c + 1 < puzzle.width && puzzle.cellRegion[r * puzzle.width + c + 1] !== a) {
            ctx.beginPath();
            ctx.moveTo(x + cell, y);
            ctx.lineTo(x + cell, y + cell);
            ctx.stroke();
          }
          if (r + 1 < puzzle.height && puzzle.cellRegion[(r + 1) * puzzle.width + c] !== a) {
            ctx.beginPath();
            ctx.moveTo(x, y + cell);
            ctx.lineTo(x + cell, y + cell);
            ctx.stroke();
          }
        }
      }

      // Pins for fixed givens & conflict badges
      for (let rid = 0; rid < puzzle.regionCount; rid++) {
        const [cr, cc] = puzzle.centers[rid]!;
        const cx = ox + (cc + 0.5) * cell;
        const cy = oy + (cr + 0.5) * cell;
        if (badSet.has(rid)) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(7, cell * 0.28), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#dc2626';
          ctx.font = `800 ${Math.max(11, Math.round(cell * 0.36))}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', cx, cy + 1);
        } else if (puzzle.givens[rid]! > 0) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(4, cell * 0.16), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ox, oy, bw, bh);
    },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  };

  return puzzleShell.register(controller);
};

registerBundle('map', () => [mapGame()]);
