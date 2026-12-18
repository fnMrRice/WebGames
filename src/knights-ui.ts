const knightsGame = (): Game => {
  const SAVE_KEY = 'puzzle.knights.v1';

  let puzzle: Knights.KnightsPuzzle = Knights.generate('easy');
  let guesses: Knights.RoleGuess[] = new Array(puzzle.count).fill(0);
  let history: Knights.RoleGuess[][] = [];
  let elapsed = 0;
  let hintIdx = -1;
  let banner: string | null = null;
  let timerHandle = 0;
  let lastTick = 0;
  let mounted = false;

  const tx = (): KnightsMessages => {
    const lang = document.documentElement.lang as Locale;
    return lang in knightsText ? knightsText[lang] : knightsText.en;
  };

  function initFor(p: Knights.KnightsPuzzle) {
    puzzle = p;
    guesses = new Array(p.count).fill(0);
    history = [];
    elapsed = 0;
    lastTick = performance.now();
    const view = get('#knightsView');
    if (view.inert) pauseRound(view, false);
    hintIdx = -1;
    banner = null;
  }

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !Array.isArray(raw.guesses) || typeof raw.seed !== 'string') return false;
    const diff: Knights.Difficulty = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Knights.generate(diff, raw.seed);
    if (raw.guesses.length !== p.count) return false;
    puzzle = p;
    guesses = raw.guesses.map(v => (v === 1 || v === 2 ? v : 0));
    history = [];
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hintIdx = -1;
    banner = null;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, guesses, elapsed });
  }

  loadSave();

  function formatTime(ms: number): string {
    const sec = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  function startTimer() {
    stopTimer();
    lastTick = performance.now();
    timerHandle = window.setInterval(() => {
      if (!mounted || Knights.validate(puzzle, guesses).solved) return;
      const now = performance.now();
      if (dialog.open || get('#knightsView').inert) { lastTick = now; return; }
      elapsed += Math.min(2000, now - lastTick);
      lastTick = now;
      const el = document.getElementById('knTime');
      if (el) displayTime(el, formatTime(elapsed));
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
    let chosenDiff: Knights.Difficulty = puzzle.difficulty;
    const diffs: { id: Knights.Difficulty; label: string }[] = [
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
    input.value = portrait.matches ? PuzzleCore.randomSeed() : puzzle.seed;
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
      initFor(Knights.generate(chosenDiff, PuzzleCore.normalizeSeed(input.value)));
      persist();
      get<HTMLDialogElement>('dialog').close();
      renderView();
    };
    wrap.appendChild(go);
    body.appendChild(wrap);
  }

  function toggleRole(idx: number, role: 1 | 2) {
    history.push(guesses.slice());
    if (history.length > 100) history.shift();
    guesses[idx] = guesses[idx] === role ? 0 : role;
    hintIdx = -1;
    banner = null;
    persist();
    renderView();
  }

  function renderView() {
    const root = get('#knightsView');
    const m = tx();
    const names = m.names.split(',');
    const v = Knights.validate(puzzle, guesses);

    root.innerHTML = '';

    const list = document.createElement('div');
    list.className = 'kn-list';

    for (let i = 0; i < puzzle.count; i++) {
      const card = document.createElement('div');
      card.className = 'kn-card';
      const g = guesses[i]!;
      if (g === 1) card.classList.add('knight');
      else if (g === 2) card.classList.add('knave');
      const st = v.statuses[i]!;
      if (st === 'bad') card.classList.add('bad');
      if (i === hintIdx) card.classList.add('hinted');

      const top = document.createElement('div');
      top.className = 'kn-top';
      const sp = document.createElement('div');
      sp.className = 'kn-speaker';
      const av = document.createElement('span');
      av.className = 'kn-avatar';
      av.textContent = String.fromCharCode(65 + i);
      const nm = document.createElement('span');
      nm.className = 'kn-name';
      nm.textContent = names[i % names.length]!;
      sp.appendChild(av);
      sp.appendChild(nm);

      const stEl = document.createElement('span');
      stEl.className = `kn-status ${st}`;
      stEl.textContent = st === 'ok' ? m.statusOk : st === 'bad' ? m.statusBad : m.statusPending;

      top.appendChild(sp);
      top.appendChild(stEl);
      card.appendChild(top);

      const quote = document.createElement('p');
      quote.className = 'kn-quote';
      quote.textContent = Knights.formatStatement(puzzle.statements[i]!, m);
      card.appendChild(quote);

      const actions = document.createElement('div');
      actions.className = 'kn-actions';
      const bK = document.createElement('button');
      bK.type = 'button';
      bK.className = `kn-role-btn${g === 1 ? ' active-knight' : ''}`;
      bK.textContent = m.knight;
      bK.onclick = () => toggleRole(i, 1);

      const bV = document.createElement('button');
      bV.type = 'button';
      bV.className = `kn-role-btn${g === 2 ? ' active-knave' : ''}`;
      bV.textContent = m.knave;
      bV.onclick = () => toggleRole(i, 2);

      actions.appendChild(bK);
      actions.appendChild(bV);
      card.appendChild(actions);

      list.appendChild(card);
    }
    root.appendChild(list);

    // Side bar
    const side = document.createElement('div');
    side.className = 'kn-side';

    const topPanel = document.createElement('section');
    topPanel.className = 'panel';

    const cfgRow = document.createElement('div');
    cfgRow.className = 'cl-config';
    const setupBtn = document.createElement('button');
    setupBtn.type = 'button';
    const dLbl = puzzle.difficulty === 'easy' ? m.easy : puzzle.difficulty === 'medium' ? m.medium : m.hard;
    setDifficultyLabel(setupBtn, t[puzzle.difficulty], dLbl + ' · ' + puzzle.seed);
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
      guesses = prev;
      hintIdx = -1;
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
      const h = Knights.getHint(puzzle, guesses);
      if (!h) return;
      hintIdx = h.index;
      banner = m.hintMsg
        .replace('{name}', names[h.index % names.length]!)
        .replace('{role}', h.role === 1 ? m.knight : m.knave);
      renderView();
    };
    tools.appendChild(hintBtn);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.title = m.reset;
    resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
    resetBtn.onclick = () => {
      history.push(guesses.slice());
      guesses = new Array(puzzle.count).fill(0);
      hintIdx = -1;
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
      <div class="cl-stat-item"><b>${v.assignedCount}/${puzzle.count}</b><span>${m.assignedStat}</span></div>
      <div class="cl-stat-item"><b>${v.conflictCount}</b><span>${m.conflictStat}</span></div>
      <time id="knTime">${formatTime(elapsed)}</time>
    `;
    topPanel.appendChild(stats);
    side.appendChild(topPanel);

    const msgPanel = document.createElement('section');
    msgPanel.className = 'panel';

    const msgBox = document.createElement('div');
    msgBox.className = 'cl-msg';
    const h2 = document.createElement('h2');
    h2.textContent = v.solved ? m.won : m.ready;
    const pEl = document.createElement('p');
    pEl.textContent = v.solved
      ? m.wonSub.replace('{time}', formatTime(elapsed))
      : v.conflictCount > 0
        ? m.checkConflict
        : m.readySub;
    msgBox.appendChild(h2);
    msgBox.appendChild(pEl);
    msgPanel.appendChild(msgBox);

    if (banner) {
      const fb = document.createElement('div');
      fb.className = 'cl-feedback';
      fb.textContent = banner;
      msgPanel.appendChild(fb);
    }

    const prog = document.createElement('progress');
    prog.max = puzzle.count;
    prog.value = v.assignedCount;
    msgPanel.appendChild(prog);

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'primary';
    newBtn.innerHTML = `<svg><use href="#plus"/></svg><span>${m.newGame}</span>`;
    newBtn.onclick = () => {
      initFor(Knights.generate(puzzle.difficulty));
      persist();
      renderView();
    };
    msgPanel.appendChild(newBtn);

    side.appendChild(msgPanel);
    root.appendChild(side);
    deductionControls(root, stats, t[puzzle.difficulty], puzzle.seed, formatTime(elapsed), v.solved,
      () => { lastTick = performance.now(); },
      () => { initFor(puzzle); persist(); renderView(); },
      openSetupDialog, () => newBtn.click());
  }

  return {
    id: 'knights', newGame: openSetupDialog,
    view: 'knightsView',
    title: () => tx().title,
    category: () => t.catDeduction,
    description: () => tx().intro,
    preview: () => svgPreviewById('knights'),
    resumable: () => !Knights.validate(puzzle, guesses).solved && guesses.some(g => g !== 0),
    launch: (opts: LaunchOptions) => {
      const diff: Knights.Difficulty = opts.difficulty ?? puzzle.difficulty;
      if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
        initFor(Knights.generate(diff, opts.seed));
        persist();
      } else if (guesses.length === 0) {
        if (!loadSave()) initFor(Knights.generate('easy'));
      }
    },
    render: () => {
      mounted = true;
      if (guesses.length === 0) {
        if (!loadSave()) initFor(Knights.generate('easy'));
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

registerBundle('knights', () => [knightsGame()]);
