const cluesGame = (): Game => {
  const SAVE_KEY = 'puzzle.clues.v1';

  let puzzle: Clues.CluesPuzzle = Clues.generate('easy');
  let revealed: boolean[] = [];
  let dimmed: boolean[] = [];
  let mistakes = 0;
  let elapsed = 0;
  let feedback: { text: string; kind: '' | 'warn' | 'err' } | null = null;
  let hintIdx = -1;
  let shakeIdx = -1;
  let timerHandle = 0;
  let lastTick = 0;
  let mounted = false;

  const tx = (): CluesMessages => {
    const lang = document.documentElement.lang as Locale;
    return lang in cluesText ? cluesText[lang] : cluesText.en;
  };

  function initForPuzzle(p: Clues.CluesPuzzle) {
    puzzle = p;
    const n = p.cols * p.rows;
    revealed = new Array<boolean>(n).fill(false);
    dimmed = new Array<boolean>(n).fill(false);
    for (const idx of p.initialRevealed) revealed[idx] = true;
    mistakes = 0;
    elapsed = 0;
    feedback = null;
    hintIdx = -1;
    shakeIdx = -1;
  }

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.revealed) || typeof raw.seed !== 'string') return false;
    const diff: Clues.Difficulty = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Clues.generate(diff, raw.seed);
    const n = p.cols * p.rows;
    if (raw.revealed.length !== n) return false;
    puzzle = p;
    revealed = raw.revealed.map(Boolean);
    for (const idx of p.initialRevealed) revealed[idx] = true;
    dimmed = Array.isArray(raw.dimmed) && raw.dimmed.length === n
      ? raw.dimmed.map(Boolean) : new Array<boolean>(n).fill(false);
    mistakes = typeof raw.mistakes === 'number' && Number.isFinite(raw.mistakes) ? Math.max(0, raw.mistakes) : 0;
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    feedback = null;
    hintIdx = -1;
    return true;
  }

  function persist() {
    save(SAVE_KEY, {
      difficulty: puzzle.difficulty,
      seed: puzzle.seed,
      revealed,
      dimmed,
      mistakes,
      elapsed,
    });
  }

  function formatTime(ms: number): string {
    const sec = Math.max(0, Math.floor(ms / 1000));
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function isWon(): boolean {
    return revealed.length > 0 && revealed.every(Boolean);
  }

  function startTimer() {
    stopTimer();
    lastTick = performance.now();
    timerHandle = window.setInterval(() => {
      if (!mounted || isWon()) return;
      const now = performance.now();
      elapsed += Math.min(2000, now - lastTick);
      lastTick = now;
      const el = document.getElementById('clTime');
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
    let chosenDiff: Clues.Difficulty = puzzle.difficulty;
    const diffs: { id: Clues.Difficulty; label: string }[] = [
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
      const seed = PuzzleCore.normalizeSeed(input.value);
      initForPuzzle(Clues.generate(chosenDiff, seed));
      persist();
      get<HTMLDialogElement>('dialog').close();
      renderView();
    };
    wrap.appendChild(go);
    body.appendChild(wrap);
  }

  function attemptAccuse(idx: number, pickCriminal: boolean) {
    if (revealed[idx] || isWon()) return;
    const m = tx();
    const names = m.names.split(',');
    const who = `${names[idx % names.length]!} (${Clues.coordLabel(puzzle.cols, idx)})`;

    const forced = Clues.computeForced(puzzle, revealed);
    const match = forced.find(f => f.index === idx);

    if (!match) {
      feedback = { text: m.notForced.replace('{name}', who), kind: 'warn' };
      shakeIdx = idx;
      renderView();
      return;
    }

    if (match.isCriminal !== pickCriminal) {
      mistakes++;
      feedback = { text: m.wrongGuess.replace('{name}', who), kind: 'err' };
      shakeIdx = idx;
      persist();
      renderView();
      return;
    }

    revealed[idx] = true;
    feedback = null;
    hintIdx = -1;
    shakeIdx = -1;
    persist();
    renderView();
  }

  function renderView() {
    const root = get('#cluesView');
    const m = tx();
    const names = m.names.split(',');
    const n = puzzle.cols * puzzle.rows;
    const revCount = revealed.filter(Boolean).length;
    const won = revCount === n;

    root.innerHTML = '';

    // Board panel
    const boardPanel = document.createElement('section');
    boardPanel.className = 'panel cl-board-panel';

    const colHeaders = document.createElement('div');
    colHeaders.className = 'cl-col-headers';
    colHeaders.style.gridTemplateColumns = `repeat(${puzzle.cols}, minmax(0, 1fr))`;
    for (let c = 0; c < puzzle.cols; c++) {
      const lbl = document.createElement('div');
      lbl.className = 'cl-col-label';
      lbl.textContent = String.fromCharCode(65 + c);
      colHeaders.appendChild(lbl);
    }
    boardPanel.appendChild(colHeaders);

    const gridWrap = document.createElement('div');
    gridWrap.className = 'cl-grid-wrap';

    const rowHeaders = document.createElement('div');
    rowHeaders.className = 'cl-row-headers';
    rowHeaders.style.gridTemplateRows = `repeat(${puzzle.rows}, minmax(0, 1fr))`;
    for (let r = 0; r < puzzle.rows; r++) {
      const lbl = document.createElement('div');
      lbl.className = 'cl-row-label';
      lbl.textContent = String(r + 1);
      rowHeaders.appendChild(lbl);
    }
    gridWrap.appendChild(rowHeaders);

    const grid = document.createElement('div');
    grid.className = 'cl-grid';
    grid.style.gridTemplateColumns = `repeat(${puzzle.cols}, minmax(0, 1fr))`;

    for (let i = 0; i < n; i++) {
      const card = document.createElement('div');
      card.className = 'cl-card';
      const isRev = revealed[i]!;
      const isCrim = ((puzzle.solutionMask >>> i) & 1) === 1;
      if (isRev) {
        card.classList.add('revealed', isCrim ? 'criminal' : 'innocent');
        if (dimmed[i]) card.classList.add('dimmed');
        card.onclick = () => {
          dimmed[i] = !dimmed[i];
          persist();
          renderView();
        };
      }
      if (i === hintIdx && !isRev) card.classList.add('hinted');
      if (i === shakeIdx && !isRev) card.classList.add('shake');

      const head = document.createElement('div');
      head.className = 'cl-head';
      const nameEl = document.createElement('span');
      nameEl.className = 'cl-name';
      nameEl.textContent = names[i % names.length]!;
      const coordEl = document.createElement('span');
      coordEl.className = 'cl-coord';
      coordEl.textContent = Clues.coordLabel(puzzle.cols, i);
      head.appendChild(nameEl);
      head.appendChild(coordEl);
      card.appendChild(head);

      if (isRev) {
        const badge = document.createElement('span');
        badge.className = 'cl-badge';
        badge.textContent = isCrim ? m.criminal : m.innocent;
        card.appendChild(badge);

        const clueEl = document.createElement('p');
        clueEl.className = 'cl-clue';
        clueEl.textContent = Clues.formatClue(puzzle.cols, puzzle.clues[i]!, m);
        card.appendChild(clueEl);
      } else {
        const btns = document.createElement('div');
        btns.className = 'cl-btns';

        const bInn = document.createElement('button');
        bInn.type = 'button';
        bInn.className = 'cl-btn cl-btn-inn';
        bInn.textContent = m.innocent;
        bInn.onclick = e => { e.stopPropagation(); attemptAccuse(i, false); };

        const bCrim = document.createElement('button');
        bCrim.type = 'button';
        bCrim.className = 'cl-btn cl-btn-crim';
        bCrim.textContent = m.criminal;
        bCrim.onclick = e => { e.stopPropagation(); attemptAccuse(i, true); };

        btns.appendChild(bInn);
        btns.appendChild(bCrim);
        card.appendChild(btns);
      }

      grid.appendChild(card);
    }

    gridWrap.appendChild(grid);
    boardPanel.appendChild(gridWrap);
    root.appendChild(boardPanel);

    // Side panel
    const side = document.createElement('div');
    side.className = 'cl-side';

    const topPanel = document.createElement('section');
    topPanel.className = 'panel';

    const cfgRow = document.createElement('div');
    cfgRow.className = 'cl-config';
    const setupBtn = document.createElement('button');
    setupBtn.type = 'button';
    const diffLabel = puzzle.difficulty === 'easy' ? m.easy : puzzle.difficulty === 'medium' ? m.medium : m.hard;
    setupBtn.textContent = `${diffLabel} · ${puzzle.seed}`;
    setupBtn.onclick = openSetupDialog;
    cfgRow.appendChild(setupBtn);

    const tools = document.createElement('div');
    tools.className = 'cl-tools';

    const hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.title = m.hint;
    hintBtn.innerHTML = '<svg><use href="#bulb"/></svg>';
    hintBtn.onclick = () => {
      if (isWon()) return;
      const forced = Clues.computeForced(puzzle, revealed);
      if (forced.length === 0) return;
      const f = forced[0]!;
      hintIdx = f.index;
      const who = `${names[f.index % names.length]!} (${Clues.coordLabel(puzzle.cols, f.index)})`;
      const role = f.isCriminal ? m.criminal : m.innocent;
      feedback = { text: m.hintMsg.replace('{name}', who).replace('{role}', role), kind: '' };
      renderView();
    };
    tools.appendChild(hintBtn);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.title = m.reset;
    resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
    resetBtn.onclick = () => {
      initForPuzzle(puzzle);
      persist();
      renderView();
    };
    tools.appendChild(resetBtn);

    cfgRow.appendChild(tools);
    topPanel.appendChild(cfgRow);

    const stats = document.createElement('div');
    stats.className = 'cl-stats';
    stats.innerHTML = `
      <div class="cl-stat-item"><b>${revCount}/${n}</b><span>${m.revealedStat}</span></div>
      <div class="cl-stat-item"><b>${mistakes}</b><span>${m.mistakesStat}</span></div>
      <time id="clTime">${formatTime(elapsed)}</time>
    `;
    topPanel.appendChild(stats);
    side.appendChild(topPanel);

    const msgPanel = document.createElement('section');
    msgPanel.className = 'panel';

    const msgBox = document.createElement('div');
    msgBox.className = 'cl-msg';
    const h2 = document.createElement('h2');
    h2.textContent = won ? m.won : m.ready;
    const pEl = document.createElement('p');
    pEl.textContent = won ? m.wonSub.replace('{time}', formatTime(elapsed)) : m.readySub;
    msgBox.appendChild(h2);
    msgBox.appendChild(pEl);
    msgPanel.appendChild(msgBox);

    if (feedback) {
      const fb = document.createElement('div');
      fb.className = `cl-feedback ${feedback.kind}`;
      fb.textContent = feedback.text;
      msgPanel.appendChild(fb);
    }

    const prog = document.createElement('progress');
    prog.max = n;
    prog.value = revCount;
    msgPanel.appendChild(prog);

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'primary';
    newBtn.innerHTML = `<svg><use href="#plus"/></svg><span>${m.newGame}</span>`;
    newBtn.onclick = () => {
      initForPuzzle(Clues.generate(puzzle.difficulty));
      persist();
      renderView();
    };
    msgPanel.appendChild(newBtn);

    side.appendChild(msgPanel);
    root.appendChild(side);
    shakeIdx = -1;
  }

  return {
    id: 'clues',
    view: 'cluesView',
    title: () => tx().title,
    category: () => t.catDeduction,
    description: () => tx().intro,
    preview: () => {
      const wrap = document.createElement('div');
      wrap.className = 'pz-preview-wrap';
      wrap.innerHTML = `<svg viewBox="0 0 120 120" class="pz-preview" aria-hidden="true">
        <rect x="8" y="8" width="48" height="48" rx="8" fill="rgba(16,185,129,0.2)" stroke="#10b981" stroke-width="2"/>
        <rect x="64" y="8" width="48" height="48" rx="8" fill="rgba(239,68,68,0.2)" stroke="#ef4444" stroke-width="2"/>
        <rect x="8" y="64" width="48" height="48" rx="8" fill="var(--surface)" stroke="var(--line)" stroke-width="2"/>
        <rect x="64" y="64" width="48" height="48" rx="8" fill="rgba(16,185,129,0.2)" stroke="#10b981" stroke-width="2"/>
        <g fill="var(--ink)" opacity="0.75">
          <rect x="16" y="20" width="24" height="4" rx="2"/><rect x="16" y="30" width="32" height="3" rx="1.5"/><rect x="16" y="38" width="20" height="3" rx="1.5"/>
          <rect x="72" y="20" width="24" height="4" rx="2"/><rect x="72" y="30" width="32" height="3" rx="1.5"/><rect x="72" y="38" width="26" height="3" rx="1.5"/>
          <rect x="72" y="76" width="24" height="4" rx="2"/><rect x="72" y="86" width="30" height="3" rx="1.5"/>
        </g>
        <text x="32" y="96" font-family="system-ui,sans-serif" font-weight="800" font-size="22" text-anchor="middle" fill="var(--accent)">?</text>
      </svg>`;
      return wrap;
    },
    resumable: () => {
      if (loadSave()) return revealed.filter(Boolean).length > puzzle.initialRevealed.length;
      initForPuzzle(Clues.generate('easy'));
      return false;
    },
    launch: (opts: LaunchOptions) => {
      const diff: Clues.Difficulty = opts.difficulty ?? puzzle.difficulty;
      if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
        initForPuzzle(Clues.generate(diff, opts.seed));
        persist();
      } else if (revealed.length === 0) {
        if (!loadSave()) initForPuzzle(Clues.generate('easy'));
      }
    },
    render: () => {
      mounted = true;
      if (revealed.length === 0) {
        if (!loadSave()) initForPuzzle(Clues.generate('easy'));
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

registerBundle('clues', () => [cluesGame()]);
