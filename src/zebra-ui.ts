const zebraGame = (): Game => {
  const SAVE_KEY = 'puzzle.zebra.v1';

  let puzzle: Zebra.ZebraPuzzle = Zebra.generate('easy');
  let grid: Zebra.GridMark[][] = [];
  let crossedClues: boolean[] = [];
  let history: Zebra.GridMark[][][] = [];
  let elapsed = 0;
  let hintTarget: { cat: number; house: number; item: number } | null = null;
  let banner: string | null = null;
  let timerHandle = 0;
  let lastTick = 0;
  let mounted = false;

  const tx = (): ZebraMessages => {
    const lang = document.documentElement.lang as Locale;
    return lang in zebraText ? zebraText[lang] : zebraText.en;
  };

  function emptyGrid(p: Zebra.ZebraPuzzle): Zebra.GridMark[][] {
    return Array.from({ length: p.categories }, () => new Array<Zebra.GridMark>(p.houses * p.houses).fill(0));
  }

  function cloneGrid(g: Zebra.GridMark[][]): Zebra.GridMark[][] {
    return g.map(row => row.slice());
  }

  function initFor(p: Zebra.ZebraPuzzle) {
    puzzle = p;
    grid = emptyGrid(p);
    crossedClues = new Array<boolean>(p.clues.length).fill(false);
    history = [];
    elapsed = 0;
    hintTarget = null;
    banner = null;
  }

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.grid) || typeof raw.seed !== 'string') return false;
    const diff: Zebra.Difficulty = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Zebra.generate(diff, raw.seed);
    if (raw.grid.length !== p.categories) return false;
    const parsed: Zebra.GridMark[][] = [];
    for (let c = 0; c < p.categories; c++) {
      const row = raw.grid[c];
      if (!Array.isArray(row) || row.length !== p.houses * p.houses) return false;
      parsed.push(row.map(v => (v === 1 || v === 2 ? v : 0)));
    }
    puzzle = p;
    grid = parsed;
    crossedClues = Array.isArray(raw.crossedClues) && raw.crossedClues.length === p.clues.length
      ? raw.crossedClues.map(Boolean)
      : new Array<boolean>(p.clues.length).fill(false);
    history = [];
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintTarget = null;
    banner = null;
    return true;
  }

  function persist() {
    save(SAVE_KEY, {
      difficulty: puzzle.difficulty,
      seed: puzzle.seed,
      grid,
      crossedClues,
      elapsed,
    });
  }

  function formatTime(ms: number): string {
    const sec = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  function startTimer() {
    stopTimer();
    lastTick = performance.now();
    timerHandle = window.setInterval(() => {
      if (!mounted || Zebra.validate(puzzle, grid).solved) return;
      const now = performance.now();
      elapsed += Math.min(2000, now - lastTick);
      lastTick = now;
      const el = document.getElementById('zbTime');
      if (el) el.textContent = formatTime(elapsed);
    }, 500);
  }

  function stopTimer() {
    if (timerHandle) {
      window.clearInterval(timerHandle);
      timerHandle = 0;
    }
  }

  function openSetupDialog() {
    const m = tx();
    modal(m.setupTitle);
    const body = get('#content');
    const wrap = document.createElement('div');
    wrap.className = 'pz-setup-form';

    const diffRow = document.createElement('div');
    diffRow.className = 'pz-diff-row';
    let chosenDiff: Zebra.Difficulty = puzzle.difficulty;
    const diffs: { id: Zebra.Difficulty; label: string }[] = [
      { id: 'easy', label: m.easy },
      { id: 'medium', label: m.medium },
      { id: 'hard', label: m.hard },
    ];
    const diffBtns: HTMLButtonElement[] = [];
    for (const d of diffs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = d.label;
      if (d.id === chosenDiff) b.classList.add('primary');
      b.onclick = () => {
        chosenDiff = d.id;
        diffBtns.forEach(btn => btn.classList.remove('primary'));
        b.classList.add('primary');
      };
      diffBtns.push(b);
      diffRow.appendChild(b);
    }
    wrap.appendChild(diffRow);

    const seedRow = document.createElement('div');
    seedRow.className = 'pz-seed-row';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = puzzle.seed;
    input.placeholder = m.seedPlaceholder;
    const shuf = document.createElement('button');
    shuf.type = 'button';
    shuf.textContent = m.shuffle;
    shuf.onclick = () => { input.value = PuzzleCore.randomSeed(); };
    seedRow.appendChild(input);
    seedRow.appendChild(shuf);
    wrap.appendChild(seedRow);

    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'primary';
    go.textContent = m.start;
    go.onclick = () => {
      initFor(Zebra.generate(chosenDiff, PuzzleCore.normalizeSeed(input.value)));
      persist();
      get<HTMLDialogElement>('dialog').close();
      renderView();
    };
    wrap.appendChild(go);
    body.appendChild(wrap);
  }

  function clickCell(cat: number, house: number, item: number, rightClick: boolean) {
    history.push(cloneGrid(grid));
    if (history.length > 150) history.shift();
    const g = grid[cat]!;
    const idx = house * puzzle.houses + item;
    const cur = g[idx]!;

    if (rightClick) {
      g[idx] = cur === 2 ? 0 : 2;
    } else {
      const next: Zebra.GridMark = cur === 0 ? 1 : cur === 1 ? 2 : 0;
      g[idx] = next;
      if (next === 1) {
        // Auto-cross conflicting items in same house and same item in other houses
        for (let v = 0; v < puzzle.houses; v++) {
          if (v !== item && g[house * puzzle.houses + v] === 0) g[house * puzzle.houses + v] = 2;
        }
        for (let h = 0; h < puzzle.houses; h++) {
          if (h !== house && g[h * puzzle.houses + item] === 0) g[h * puzzle.houses + item] = 2;
        }
      }
    }
    hintTarget = null;
    banner = null;
    persist();
    renderView();
  }

  function renderView() {
    const root = get('#zebraView');
    const m = tx();
    const v = Zebra.validate(puzzle, grid);
    const badClueSet = new Set(v.badClues);

    root.innerHTML = '';

    // Left main column: House summary + Elimination Matrix
    const main = document.createElement('div');
    main.className = 'zb-main';

    // House summary strip
    const sumPanel = document.createElement('section');
    sumPanel.className = 'panel';
    const sumGrid = document.createElement('div');
    sumGrid.className = 'zb-summary';
    sumGrid.style.gridTemplateColumns = `repeat(${puzzle.houses}, minmax(0, 1fr))`;

    for (let h = 0; h < puzzle.houses; h++) {
      const hc = document.createElement('div');
      hc.className = 'zb-house-card';
      const title = document.createElement('div');
      title.className = 'zb-house-title';
      title.textContent = m.houseLabel.replace('{h}', String(h + 1));
      hc.appendChild(title);

      for (let c = 0; c < puzzle.categories; c++) {
        const g = grid[c]!;
        let picked = -1;
        for (let item = 0; item < puzzle.houses; item++) {
          if (g[h * puzzle.houses + item] === 1) { picked = item; break; }
        }
        const row = document.createElement('div');
        row.className = 'zb-house-row';
        const catEl = document.createElement('span');
        catEl.className = 'zb-house-cat';
        catEl.textContent = Zebra.catName(c, m);
        const valEl = document.createElement('span');
        valEl.className = `zb-house-val${picked < 0 ? ' empty' : ''}`;
        valEl.textContent = picked >= 0 ? Zebra.itemName(c, picked, m) : '—';
        row.appendChild(catEl);
        row.appendChild(valEl);
        hc.appendChild(row);
      }
      sumGrid.appendChild(hc);
    }
    sumPanel.appendChild(sumGrid);
    main.appendChild(sumPanel);

    // Elimination Grid Panel
    const matPanel = document.createElement('section');
    matPanel.className = 'panel';
    const matTitle = document.createElement('h3');
    matTitle.className = 'zb-section-title';
    matTitle.textContent = m.gridHeading;
    matPanel.appendChild(matTitle);

    const matWrap = document.createElement('div');
    matWrap.className = 'zb-matrix-wrap';

    for (let c = 0; c < puzzle.categories; c++) {
      const table = document.createElement('table');
      table.className = 'zb-cat-table';
      const thead = document.createElement('thead');
      const hr = document.createElement('tr');
      const th0 = document.createElement('th');
      th0.className = 'zb-cat-head';
      th0.textContent = Zebra.catName(c, m);
      hr.appendChild(th0);
      for (let item = 0; item < puzzle.houses; item++) {
        const th = document.createElement('th');
        th.textContent = Zebra.itemName(c, item, m);
        hr.appendChild(th);
      }
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      for (let h = 0; h < puzzle.houses; h++) {
        const tr = document.createElement('tr');
        const rowTh = document.createElement('th');
        rowTh.textContent = m.houseLabel.replace('{h}', String(h + 1));
        tr.appendChild(rowTh);

        for (let item = 0; item < puzzle.houses; item++) {
          const td = document.createElement('td');
          const mark = grid[c]![h * puzzle.houses + item]!;
          td.className = 'zb-cell';
          if (mark === 1) { td.classList.add('yes'); td.textContent = '✓'; }
          else if (mark === 2) { td.classList.add('no'); td.textContent = '×'; }
          if (hintTarget && hintTarget.cat === c && hintTarget.house === h && hintTarget.item === item) {
            td.classList.add('hinted');
          }
          td.onclick = () => clickCell(c, h, item, false);
          td.oncontextmenu = e => { e.preventDefault(); clickCell(c, h, item, true); };
          tr.appendChild(td);
        }
        tbody.appendChild(tr);
      }
      table.appendChild(tbody);
      matWrap.appendChild(table);
    }

    matPanel.appendChild(matWrap);
    main.appendChild(matPanel);
    root.appendChild(main);

    // Right sidebar: controls + clues
    const side = document.createElement('div');
    side.className = 'zb-side';

    const topPanel = document.createElement('section');
    topPanel.className = 'panel';

    const cfgRow = document.createElement('div');
    cfgRow.className = 'cl-config';
    const setupBtn = document.createElement('button');
    setupBtn.type = 'button';
    const dLbl = puzzle.difficulty === 'easy' ? m.easy : puzzle.difficulty === 'medium' ? m.medium : m.hard;
    setupBtn.textContent = `${dLbl} · ${puzzle.seed}`;
    setupBtn.onclick = openSetupDialog;
    cfgRow.appendChild(setupBtn);

    const tools = document.createElement('div');
    tools.className = 'cl-tools';

    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.title = m.undo;
    undoBtn.disabled = history.length === 0;
    undoBtn.innerHTML = '<svg><use href="#undoIcon"/></svg>';
    undoBtn.onclick = () => {
      const prev = history.pop();
      if (!prev) return;
      grid = prev;
      hintTarget = null;
      banner = null;
      persist();
      renderView();
    };
    tools.appendChild(undoBtn);

    const hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.title = m.hint;
    hintBtn.innerHTML = '<svg><use href="#bulb"/></svg>';
    hintBtn.onclick = () => {
      const h = Zebra.getHint(puzzle, grid);
      if (!h) return;
      hintTarget = h;
      banner = m.hintMsg
        .replace('{h}', String(h.house + 1))
        .replace('{item}', Zebra.itemName(h.cat, h.item, m));
      renderView();
    };
    tools.appendChild(hintBtn);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.title = m.reset;
    resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
    resetBtn.onclick = () => {
      history.push(cloneGrid(grid));
      grid = emptyGrid(puzzle);
      crossedClues = new Array<boolean>(puzzle.clues.length).fill(false);
      hintTarget = null;
      banner = null;
      persist();
      renderView();
    };
    tools.appendChild(resetBtn);

    cfgRow.appendChild(tools);
    topPanel.appendChild(cfgRow);

    const stats = document.createElement('div');
    stats.className = 'cl-stats';
    stats.innerHTML = `
      <div class="cl-stat-item"><b>${v.matchedCount}/${v.totalSlots}</b><span>${m.assignedStat}</span></div>
      <div class="cl-stat-item"><b>${v.conflictCount}</b><span>${m.conflictStat}</span></div>
      <time id="zbTime">${formatTime(elapsed)}</time>
    `;
    topPanel.appendChild(stats);

    const msgBox = document.createElement('div');
    msgBox.className = 'cl-msg';
    const h2 = document.createElement('h2');
    h2.textContent = v.solved ? m.won : m.ready;
    const pEl = document.createElement('p');
    pEl.textContent = v.solved ? m.wonSub.replace('{time}', formatTime(elapsed)) : m.readySub;
    msgBox.appendChild(h2);
    msgBox.appendChild(pEl);
    topPanel.appendChild(msgBox);

    if (banner) {
      const fb = document.createElement('div');
      fb.className = 'cl-feedback';
      fb.textContent = banner;
      topPanel.appendChild(fb);
    }

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'primary';
    newBtn.innerHTML = `<svg><use href="#plus"/></svg><span>${m.newGame}</span>`;
    newBtn.onclick = () => {
      initFor(Zebra.generate(puzzle.difficulty));
      persist();
      renderView();
    };
    topPanel.appendChild(newBtn);
    side.appendChild(topPanel);

    // Clues list panel
    const cluesPanel = document.createElement('section');
    cluesPanel.className = 'panel';
    const clTitle = document.createElement('h3');
    clTitle.className = 'zb-section-title';
    clTitle.textContent = m.cluesHeading;
    cluesPanel.appendChild(clTitle);

    const clList = document.createElement('div');
    clList.className = 'zb-clues-list';
    puzzle.clues.forEach((cl, idx) => {
      const item = document.createElement('div');
      item.className = 'zb-clue-item';
      if (crossedClues[idx]) item.classList.add('done');
      if (badClueSet.has(idx)) item.classList.add('bad');
      item.textContent = `${idx + 1}. ${Zebra.formatClue(puzzle.houses, cl, m)}`;
      item.onclick = () => {
        crossedClues[idx] = !crossedClues[idx];
        persist();
        renderView();
      };
      clList.appendChild(item);
    });
    cluesPanel.appendChild(clList);
    side.appendChild(cluesPanel);

    root.appendChild(side);
  }

  return {
    id: 'zebra',
    view: 'zebraView',
    title: () => tx().title,
    category: () => t.catMines,
    description: () => tx().intro,
    preview: () => {
      const wrap = document.createElement('div');
      wrap.className = 'pz-preview-wrap';
      wrap.innerHTML = `<svg viewBox="0 0 120 120" class="pz-preview" aria-hidden="true">
        <rect x="10" y="10" width="100" height="100" rx="9" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <rect x="10" y="10" width="100" height="24" fill="var(--key)"/>
        <rect x="10" y="10" width="26" height="100" fill="var(--key)"/>
        <g stroke="var(--line)" stroke-width="1.4">
          <line x1="36" y1="10" x2="36" y2="110"/><line x1="61" y1="10" x2="61" y2="110"/><line x1="86" y1="10" x2="86" y2="110"/>
          <line x1="10" y1="34" x2="110" y2="34"/><line x1="10" y1="59" x2="110" y2="59"/><line x1="10" y1="84" x2="110" y2="84"/>
        </g>
        <g font-family="system-ui,sans-serif" font-weight="800" font-size="14" text-anchor="middle">
          <text x="48" y="52" fill="#10b981">✓</text><text x="73" y="52" fill="var(--muted)">×</text><text x="98" y="52" fill="var(--muted)">×</text>
          <text x="48" y="77" fill="var(--muted)">×</text><text x="73" y="77" fill="var(--muted)">×</text><text x="98" y="77" fill="#10b981">✓</text>
          <text x="48" y="102" fill="var(--muted)">×</text><text x="73" y="102" fill="#10b981">✓</text><text x="98" y="102" fill="var(--muted)">×</text>
        </g>
      </svg>`;
      return wrap;
    },
    resumable: () => {
      if (loadSave()) return grid.some(r => r.some(v => v !== 0));
      initFor(Zebra.generate('easy'));
      return false;
    },
    launch: (opts: LaunchOptions) => {
      const diff: Zebra.Difficulty = opts.difficulty ?? puzzle.difficulty;
      if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
        initFor(Zebra.generate(diff, opts.seed));
        persist();
      } else if (grid.length === 0) {
        if (!loadSave()) initFor(Zebra.generate('easy'));
      }
    },
    render: () => {
      mounted = true;
      if (grid.length === 0) {
        if (!loadSave()) initFor(Zebra.generate('easy'));
      }
      renderView();
      startTimer();
    },
    leave: () => {
      mounted = false;
      stopTimer();
      persist();
    },
    help: () => {
      const m = tx();
      modal(m.title);
      paragraph(m.intro);
      paragraph(m.rules1);
      paragraph(m.rules2);
      paragraph(m.rules3);
    },
  };
};

registerBundle('zebra', () => [zebraGame()]);
