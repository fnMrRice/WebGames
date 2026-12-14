const palisadeGame = (): Game => {
  const SAVE_KEY = 'puzzle.palisade.v1';

  let puzzle: Palisade.PalisadePuzzle = Palisade.generate('easy');
  let marks: Palisade.EdgeMark[] = new Array(Palisade.totalEdgeCount(puzzle.width, puzzle.height)).fill(0);
  let history: Palisade.EdgeMark[][] = [];
  let elapsed = 0;
  let hintEdge = -1;
  let hintTimer = 0;

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.marks) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Palisade.generate(diff, raw.seed);
    const eCount = Palisade.totalEdgeCount(p.width, p.height);
    if (raw.marks.length !== eCount) return false;
    puzzle = p;
    marks = raw.marks.map(v => (v === 1 || v === 2 ? v : 0));
    history = [];
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintEdge = -1;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, marks, elapsed });
  }

  function layout(w: number, h: number) {
    const pad = 18;
    const cell = Math.floor(Math.min((w - pad * 2) / puzzle.width, (h - pad * 2) / puzzle.height));
    const bw = cell * puzzle.width;
    const bh = cell * puzzle.height;
    const ox = Math.floor((w - bw) / 2);
    const oy = Math.floor((h - bh) / 2);
    return { cell, bw, bh, ox, oy };
  }

  function edgeAt(x: number, y: number, w: number, h: number): number {
    const { cell, ox, oy } = layout(w, h);
    const gx = (x - ox) / cell;
    const gy = (y - oy) / cell;
    if (gx < -0.2 || gx > puzzle.width + 0.2 || gy < -0.2 || gy > puzzle.height + 0.2) return -1;

    const thr = 0.28;
    const nr = Math.round(gy);
    const nc = Math.round(gx);
    const distH = Math.abs(gy - nr);
    const distV = Math.abs(gx - nc);

    if (distH < distV && distH < thr && nr >= 1 && nr <= puzzle.height - 1) {
      const c = Math.floor(gx);
      if (c >= 0 && c < puzzle.width) return Palisade.hEdgeIndex(puzzle.width, nr - 1, c);
    } else if (distV <= distH && distV < thr && nc >= 1 && nc <= puzzle.width - 1) {
      const r = Math.floor(gy);
      if (r >= 0 && r < puzzle.height) return Palisade.vEdgeIndex(puzzle.width, puzzle.height, r, nc - 1);
    }
    return -1;
  }

  const controller: PuzzleController = {
    id: 'palisade',
    title: tx => tx.palisadeTitle,
    intro: tx => tx.palisadeIntro,
    rules: tx => [tx.palisadeRules1, tx.palisadeRules2, tx.palisadeRules3],
    modeLabels: tx => [tx.palisadeModeA, tx.palisadeModeB],
    preview: () => puzzleShell.svgPreview(`
      <rect x="10" y="10" width="100" height="100" rx="8" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.6"/>
      <g stroke="var(--line)" stroke-width="1.2">
        <line x1="35" y1="10" x2="35" y2="110"/><line x1="60" y1="10" x2="60" y2="110"/><line x1="85" y1="10" x2="85" y2="110"/>
        <line x1="10" y1="35" x2="110" y2="35"/><line x1="10" y1="60" x2="110" y2="60"/><line x1="10" y1="85" x2="110" y2="85"/>
      </g>
      <path d="M60 10V60H10 M60 60H110 M60 60V110" fill="none" stroke="var(--accent)" stroke-width="3.6" stroke-linecap="round"/>
      <g font-family="system-ui,sans-serif" font-weight="700" font-size="14" text-anchor="middle" fill="var(--ink)">
        <text x="22" y="28">2</text><text x="97" y="53">2</text>
        <text x="47" y="78">2</text><text x="72" y="103">2</text>
      </g>
    `),
    resumable: () => {
      if (loadSave()) return true;
      puzzle = Palisade.generate('easy');
      marks = new Array(Palisade.totalEdgeCount(puzzle.width, puzzle.height)).fill(0);
      return false;
    },
    getInfo: tx => {
      const v = Palisade.validate(puzzle, marks);
      return {
        statLabel: tx.palisadeStat,
        statValue: `${v.validRegions}/${v.totalRegions}`,
        errorCount: v.errorCount,
        progressDone: v.validRegions,
        progressTotal: Math.max(1, v.totalRegions),
        title: v.solved ? tx.won : tx.palisadeReady.replace('{k}', String(puzzle.regionSize)),
        subtitle: v.solved ? tx.wonSub.replace('{time}', '') : tx.palisadeSub,
        won: v.solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = Palisade.generate(diff, seed);
      marks = new Array(Palisade.totalEdgeCount(puzzle.width, puzzle.height)).fill(0);
      history = [];
      elapsed = 0;
      hintEdge = -1;
      persist();
    },
    reset: () => {
      if (marks.every(m => m === 0)) return;
      history.push(marks.slice());
      marks = new Array(Palisade.totalEdgeCount(puzzle.width, puzzle.height)).fill(0);
      hintEdge = -1;
      persist();
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      marks = prev;
      hintEdge = -1;
      persist();
      return true;
    },
    hint: tx => {
      const h = Palisade.getHint(puzzle, marks);
      if (!h) return null;
      hintEdge = h.edge;
      hintTimer = performance.now() + 2600;
      return h.wall ? tx.palisadeHintAdd : tx.palisadeHintRemove;
    },
    onPointerDown: (x, y, button, altMode, w, h) => {
      const e = edgeAt(x, y, w, h);
      if (e < 0) return false;
      const isOpen = button === 2 || (button === 0 && altMode);
      const target: Palisade.EdgeMark = isOpen ? 2 : 1;
      history.push(marks.slice());
      if (history.length > 200) history.shift();
      marks[e] = marks[e] === target ? 0 : target;
      hintEdge = -1;
      persist();
      return true;
    },
    draw: (ctx, w, h, colors, now) => {
      const { cell, bw, bh, ox, oy } = layout(w, h);
      const v = Palisade.validate(puzzle, marks);
      const badClues = new Set(v.badClues);
      const okClues = new Set(v.okClues);
      const compCells = new Set(v.completeRegionCells);

      ctx.fillStyle = colors.surface;
      ctx.fillRect(ox, oy, bw, bh);

      // Highlight complete equal-size regions softly
      for (let i = 0; i < puzzle.width * puzzle.height; i++) {
        const r = Math.floor(i / puzzle.width);
        const c = i % puzzle.width;
        const x = ox + c * cell;
        const y = oy + r * cell;
        if (compCells.has(i)) {
          ctx.fillStyle = colors.dark ? 'rgba(52,211,153,0.12)' : 'rgba(16,185,129,0.10)';
          ctx.fillRect(x, y, cell, cell);
        }
        const clue = puzzle.clues[i]!;
        if (clue >= 0) {
          ctx.fillStyle = badClues.has(i)
            ? '#ef4444'
            : okClues.has(i)
              ? (colors.dark ? '#34d399' : '#15803d')
              : colors.ink;
          ctx.font = `700 ${Math.round(cell * 0.44)}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(clue), x + cell / 2, y + cell / 2 + 1);
        }
      }

      // Dashed faint interior grid
      ctx.strokeStyle = colors.line;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      for (let r = 1; r < puzzle.height; r++) {
        ctx.beginPath();
        ctx.moveTo(ox, oy + r * cell);
        ctx.lineTo(ox + bw, oy + r * cell);
        ctx.stroke();
      }
      for (let c = 1; c < puzzle.width; c++) {
        ctx.beginPath();
        ctx.moveTo(ox + c * cell, oy);
        ctx.lineTo(ox + c * cell, oy + bh);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Interior walls & open marks
      const hc = Palisade.hEdgeCount(puzzle.width, puzzle.height);
      const eCount = Palisade.totalEdgeCount(puzzle.width, puzzle.height);
      for (let e = 0; e < eCount; e++) {
        let x1: number, y1: number, x2: number, y2: number;
        if (e < hc) {
          const r = Math.floor(e / puzzle.width);
          const c = e % puzzle.width;
          x1 = ox + c * cell;
          y1 = oy + (r + 1) * cell;
          x2 = ox + (c + 1) * cell;
          y2 = y1;
        } else {
          const ve = e - hc;
          const r = Math.floor(ve / (puzzle.width - 1));
          const c = ve % (puzzle.width - 1);
          x1 = ox + (c + 1) * cell;
          y1 = oy + r * cell;
          x2 = x1;
          y2 = oy + (r + 1) * cell;
        }

        if (marks[e] === 1) {
          ctx.strokeStyle = colors.accent;
          ctx.lineWidth = Math.max(3.5, cell * 0.08);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        } else if (marks[e] === 2) {
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const s = Math.max(3, cell * 0.08);
          ctx.strokeStyle = colors.muted;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(mx - s, my - s);
          ctx.lineTo(mx + s, my + s);
          ctx.moveTo(mx + s, my - s);
          ctx.lineTo(mx - s, my + s);
          ctx.stroke();
        }

        if (e === hintEdge && now < hintTimer) {
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      // Outer border wall
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 3;
      ctx.strokeRect(ox, oy, bw, bh);
    },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  };

  return puzzleShell.register(controller);
};

registerBundle('palisade', () => [palisadeGame()]);
