const untangleGame = (): Game => {
  const SAVE_KEY = 'puzzle.untangle.v1';

  let puzzle: Untangle.UntanglePuzzle = Untangle.generate('easy');
  let points: Untangle.Point[] = puzzle.initial.map(p => ({ x: p.x, y: p.y }));
  let history: Untangle.Point[][] = [];
  let dragging = -1;
  let preDragSnap: Untangle.Point[] | null = null;
  let movedDuringDrag = false;
  let elapsed = 0;
  let hintNode = -1;
  let hintTimer = 0;

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.points) || typeof raw.seed !== 'string') return false;
    const diff = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Untangle.generate(diff, raw.seed);
    if (raw.points.length !== p.nodeCount) return false;
    const parsed: Untangle.Point[] = [];
    for (const item of raw.points) {
      if (!isObject(item) || typeof item.x !== 'number' || typeof item.y !== 'number') return false;
      parsed.push({
        x: Math.max(0.05, Math.min(0.95, item.x)),
        y: Math.max(0.05, Math.min(0.95, item.y)),
      });
    }
    puzzle = p;
    points = parsed;
    history = [];
    dragging = -1;
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintNode = -1;
    return true;
  }

  function resumable() {
    return points.some((p, i) => p.x !== puzzle.initial[i]!.x || p.y !== puzzle.initial[i]!.y)
      && !Untangle.evaluate(puzzle.edges, points).solved;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, points, elapsed, resumable: resumable() });
  }

  loadSave();

  function toCanvas(p: Untangle.Point, w: number, h: number): [number, number] {
    const pad = 16;
    const side = Math.min(w, h) - pad * 2;
    const ox = (w - side) / 2;
    const oy = (h - side) / 2;
    return [ox + p.x * side, oy + p.y * side];
  }

  function fromCanvas(x: number, y: number, w: number, h: number): Untangle.Point {
    const pad = 16;
    const side = Math.min(w, h) - pad * 2;
    const ox = (w - side) / 2;
    const oy = (h - side) / 2;
    return {
      x: Math.max(0.05, Math.min(0.95, (x - ox) / side)),
      y: Math.max(0.05, Math.min(0.95, (y - oy) / side)),
    };
  }

  const controller: PuzzleController = {
    id: 'untangle',
    title: tx => tx.untangleTitle,
    intro: tx => tx.untangleIntro,
    rules: tx => [tx.untangleRules1, tx.untangleRules2, tx.untangleRules3],
    modeLabels: tx => [tx.untangleModeA, tx.untangleModeB],
    preview: () => svgPreviewById('untangle'),
    resumable,
    getInfo: tx => {
      const info = Untangle.evaluate(puzzle.edges, points);
      const clearEdges = info.crossingEdges.filter(c => !c).length;
      return {
        statLabel: tx.untangleStat,
        statValue: String(info.totalCrossings),
        errorCount: info.totalCrossings,
        progressDone: clearEdges,
        progressTotal: Math.max(1, puzzle.edges.length),
        title: info.solved ? tx.won : tx.untangleReady,
        subtitle: info.solved ? tx.wonSub.replace('{time}', '') : tx.untangleSub,
        won: info.solved,
        canUndo: history.length > 0,
        difficulty: puzzle.difficulty,
        seed: puzzle.seed,
      };
    },
    newGame: (diff, seed) => {
      puzzle = Untangle.generate(diff, seed);
      points = puzzle.initial.map(p => ({ x: p.x, y: p.y }));
      history = [];
      dragging = -1;
      elapsed = 0;
      hintNode = -1;
      persist();
    },
    reset: () => {
      history.push(points.map(p => ({ x: p.x, y: p.y })));
      points = puzzle.initial.map(p => ({ x: p.x, y: p.y }));
      dragging = -1;
      hintNode = -1;
      persist();
    },
    undo: () => {
      const prev = history.pop();
      if (!prev) return false;
      points = prev;
      dragging = -1;
      hintNode = -1;
      persist();
      return true;
    },
    hint: tx => {
      const plan = Untangle.analyzeMove(puzzle, points);
      if (!plan) return null;
      hintNode = plan.index;
      hintTimer = performance.now() + 3600;
      const why = hintText('逐个试移到参考位置，选择交叉最少的方案。交叉数',
        '逐個試移到參考位置，選擇交叉最少的方案。交叉數',
        'Test each node at its reference position and minimize crossings. Crossings',
        '各点を参考位置に動かして交差が最少になる手を選択。交差数');
      const note = plan.after < plan.before ? '' : hintText('这步先调整布局，交叉不会立即减少。',
        '這步先調整佈局，交叉不會立即減少。','This setup move does not reduce crossings yet.','準備の手なので、まだ交差は減りません。');
      return [why + ' ' + plan.before + ' → ' + plan.after, note, tx.untangleHintMove].filter(Boolean).join('\n');
    },
    onPointerDown: (x, y, button, _altMode, w, h) => {
      if (button !== 0) return false;
      let best = -1;
      let bestD = 24;
      for (let i = 0; i < points.length; i++) {
        const [cx, cy] = toCanvas(points[i]!, w, h);
        const d = Math.hypot(x - cx, y - cy);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      if (best < 0) return false;
      dragging = best;
      preDragSnap = points.map(p => ({ x: p.x, y: p.y }));
      movedDuringDrag = false;
      return true;
    },
    onPointerMove: (x, y, buttons, _altMode, w, h) => {
      if (dragging < 0 || buttons === 0) return false;
      points[dragging] = fromCanvas(x, y, w, h);
      movedDuringDrag = true;
      return true;
    },
    onPointerUp: () => {
      if (dragging >= 0 && movedDuringDrag && preDragSnap) {
        history.push(preDragSnap);
        if (history.length > 200) history.shift();
        persist();
      }
      dragging = -1;
      preDragSnap = null;
      movedDuringDrag = false;
      return false;
    },
    onPointerLeave: () => {
      if (dragging >= 0 && movedDuringDrag && preDragSnap) {
        history.push(preDragSnap);
        persist();
      }
      dragging = -1;
      preDragSnap = null;
      movedDuringDrag = false;
    },
    draw: (ctx, w, h, colors, now) => {
      const info = Untangle.evaluate(puzzle.edges, points);

      // Subtle arena circle
      ctx.fillStyle = colors.surface;
      ctx.fillRect(0, 0, w, h);

      // Draw clear edges first, then crossing edges on top
      for (let pass = 0; pass < 2; pass++) {
        const drawCross = pass === 1;
        for (let i = 0; i < puzzle.edges.length; i++) {
          const isCross = info.crossingEdges[i]!;
          if (isCross !== drawCross) continue;
          const [u, v] = puzzle.edges[i]!;
          const [x1, y1] = toCanvas(points[u]!, w, h);
          const [x2, y2] = toCanvas(points[v]!, w, h);
          ctx.strokeStyle = isCross
            ? (colors.dark ? 'rgba(248,113,113,0.78)' : 'rgba(220,38,38,0.68)')
            : info.solved
              ? (colors.dark ? '#34d399' : '#16a34a')
              : (colors.dark ? 'rgba(96,165,250,0.72)' : 'rgba(37,99,235,0.62)');
          ctx.lineWidth = isCross ? 2.4 : 2.2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }

      // Hint target ring
      if (hintNode >= 0 && now < hintTimer) {
        const [hx, hy] = toCanvas(points[hintNode]!, w, h);
        const [txp, typ] = toCanvas(puzzle.solution[hintNode]!, w, h);
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(txp, typ);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(txp, typ, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw nodes
      const r = puzzle.nodeCount > 12 ? 9 : 11;
      for (let i = 0; i < points.length; i++) {
        const [cx, cy] = toCanvas(points[i]!, w, h);
        const isDrag = i === dragging;
        const isHint = i === hintNode && now < hintTimer;
        ctx.fillStyle = isDrag
          ? colors.accent
          : isHint
            ? '#f59e0b'
            : info.solved
              ? (colors.dark ? '#34d399' : '#16a34a')
              : colors.surface;
        ctx.strokeStyle = isDrag ? colors.ink : isHint ? '#d97706' : colors.ink;
        ctx.lineWidth = isDrag ? 3 : 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, isDrag ? r + 2 : r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    },
    getElapsed: () => elapsed,
    setElapsed: ms => { elapsed = ms; },
    persist,
  };

  return puzzleShell.register(controller);
};

registerBundle('untangle', () => [untangleGame()]);
