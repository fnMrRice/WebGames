const cryptarithmGame = (): Game => {
  const SAVE_KEY = 'puzzle.cryptarithm.v1';

  let puzzle: Cryptarithm.CryptarithmPuzzle = Cryptarithm.generate('easy');
  let mapping: Record<string, number> = {};
  let history: Record<string, number>[] = [];
  let selectedLetter = '';
  let elapsed = 0;
  let hint: { proof: Cryptarithm.Hint; stage: number; total: number } | null = null;
  let timerHandle = 0;
  let lastTick = 0;
  let mounted = false;

  const tx = (): CryptarithmMessages => {
    const lang = document.documentElement.lang as Locale;
    return lang in cryptarithmText ? cryptarithmText[lang] : cryptarithmText.en;
  };

  function initFor(p: Cryptarithm.CryptarithmPuzzle) {
    puzzle = p;
    mapping = {};
    history = [];
    selectedLetter = p.letters[0] ?? '';
    elapsed = 0;
    lastTick = performance.now();
    const view = get('#cryptarithmView');
    if (view.inert) pauseRound(view, false);
    hint = null;
  }

  function loadSave(): boolean {
    const raw = read(SAVE_KEY);
    if (!isObject(raw) || !isObject(raw.mapping) || typeof raw.seed !== 'string') return false;
    const diff: Cryptarithm.Difficulty = raw.difficulty === 'easy' || raw.difficulty === 'medium' || raw.difficulty === 'hard'
      ? raw.difficulty : 'easy';
    const p = Cryptarithm.generate(diff, raw.seed);
    puzzle = p;
    mapping = {};
    for (const ch of p.letters) {
      const v = raw.mapping[ch];
      if (typeof v === 'number' && v >= 0 && v <= 9) mapping[ch] = v;
    }
    history = [];
    selectedLetter = p.letters.find(ch => mapping[ch] === undefined) ?? p.letters[0] ?? '';
    elapsed = typeof raw.elapsed === 'number' && Number.isFinite(raw.elapsed) ? Math.max(0, raw.elapsed) : 0;
    hint = null;
    return true;
  }

  const resumable = () => !Cryptarithm.validate(puzzle, mapping).solved && Object.keys(mapping).length > 0;

  function persist() {
    save(SAVE_KEY, { resumable: resumable(), difficulty: puzzle.difficulty, seed: puzzle.seed, mapping, elapsed });
  }

  if (!loadSave()) initFor(puzzle);

  function formatTime(ms: number): string {
    const sec = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  function startTimer() {
    stopTimer();
    lastTick = performance.now();
    timerHandle = window.setInterval(() => {
      if (!mounted || Cryptarithm.validate(puzzle, mapping).solved) return;
      const now = performance.now();
      if (dialog.open || get('#cryptarithmView').inert) { lastTick = now; return; }
      elapsed += Math.min(2000, now - lastTick);
      lastTick = now;
      const el = document.getElementById('crTime');
      if (el) displayTime(el, formatTime(elapsed));
    }, 500);
  }

  function stopTimer() {
    if (timerHandle) {
      window.clearInterval(timerHandle);
      timerHandle = 0;
    }
  }

  function revealedHint() {
    return hint && hint.stage === hint.total - 1 ? hint.proof : null;
  }

  function showHint(stage = 0) {
    const proof = hint?.proof ?? Cryptarithm.getHint(puzzle, mapping);
    if (!proof) return;
    const total = hint?.total ?? Cryptarithm.hintPages(proof, tx()).length;
    if (stage < 0 || stage >= total) return;
    hint = { proof, stage, total };
    renderView();
    get('#cryptarithmView').querySelector(total > 1 ? '.pz-hint-nav' : '.cl-feedback')?.scrollIntoView({ block: 'nearest' });
  }

  function closeHint() {
    hint = null;
    renderView();
  }

  function selectLetter(ch: string) {
    selectedLetter = ch;
    closeHint();
  }

  function assignDigit(digit: number | null) {
    // The suggested letter is only a temporary selection while the conclusion
    // is visible. Back and Close restore the player's own selection.
    selectedLetter = revealedHint()?.letter ?? selectedLetter;
    if (!selectedLetter) return;
    history.push({ ...mapping });
    if (history.length > 150) history.shift();
    if (digit === null) {
      delete mapping[selectedLetter];
    } else if (mapping[selectedLetter] === digit) {
      delete mapping[selectedLetter];
    } else {
      mapping[selectedLetter] = digit;
      // Advance to next unassigned letter automatically
      const nextUnassigned = puzzle.letters.find(ch => mapping[ch] === undefined);
      if (nextUnassigned) selectedLetter = nextUnassigned;
    }
    hint = null;
    persist();
    renderView();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!mounted || dialog.open || get('#cryptarithmView').inert || e.defaultPrevented ||
        e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.matches('input, textarea, select'))) return;
    if (e.key === 'Escape' && hint) {
      e.preventDefault();
      closeHint();
    } else if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      assignDigit(Number(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      assignDigit(null);
    } else if (e.key.length === 1) {
      const up = e.key.toUpperCase();
      if (puzzle.letters.includes(up)) {
        selectLetter(up);
      } else if (up === 'H' && !e.repeat) {
        e.preventDefault();
        showHint(hint ? hint.stage + 1 : 0);
      }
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
    let chosenDiff: Cryptarithm.Difficulty = puzzle.difficulty;
    const diffs: { id: Cryptarithm.Difficulty; label: string }[] = [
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
      initFor(Cryptarithm.generate(chosenDiff, PuzzleCore.normalizeSeed(input.value)));
      persist();
      get<HTMLDialogElement>('dialog').close();
      renderView();
    };
    wrap.appendChild(go);
    body.appendChild(wrap);
  }

  function renderView() {
    const root = get('#cryptarithmView');
    const m = tx();
    const v = Cryptarithm.validate(puzzle, mapping);
    const conflictSet = new Set<string>([...v.leadZeroLetters, ...v.dupLetters]);
    const usedDigits = new Set<number>(Object.values(mapping));
    const revealed = revealedHint();
    const selected = revealed?.letter ?? selectedLetter;

    root.innerHTML = '';

    // Main equation & keypad panel
    const board = document.createElement('section');
    board.className = 'panel cr-board';

    const eq = document.createElement('div');
    eq.className = 'cr-equation';

    const buildWordRow = (word: string, prefix: string) => {
      const row = document.createElement('div');
      row.className = 'cr-row';
      if (prefix) {
        const p = document.createElement('span');
        p.className = 'cr-plus';
        p.textContent = prefix;
        row.appendChild(p);
      }
      for (const ch of word) {
        const tile = document.createElement('div');
        tile.className = 'cr-tile';
        if (ch === selected) tile.classList.add('selected');
        if (conflictSet.has(ch)) tile.classList.add('conflict');
        if (ch === revealed?.letter) tile.classList.add('hinted');
        if (v.solved) tile.classList.add('solved');

        const lEl = document.createElement('span');
        lEl.className = 'cr-letter';
        lEl.textContent = ch;
        const dEl = document.createElement('span');
        const val = mapping[ch];
        dEl.className = `cr-digit${val === undefined ? ' empty' : ''}`;
        dEl.textContent = val === undefined ? '?' : String(val);

        tile.appendChild(lEl);
        tile.appendChild(dEl);
        tile.onclick = () => selectLetter(ch);
        row.appendChild(tile);
      }
      return row;
    };

    eq.appendChild(buildWordRow(puzzle.word1, ''));
    eq.appendChild(buildWordRow(puzzle.word2, '+'));
    const div = document.createElement('div');
    div.className = 'cr-divider';
    eq.appendChild(div);
    eq.appendChild(buildWordRow(puzzle.result, ''));
    board.appendChild(eq);

    // Letter chips bar
    const chips = document.createElement('div');
    chips.className = 'cr-chips';
    for (const ch of puzzle.letters) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cr-chip';
      if (ch === selected) btn.classList.add('selected');
      if (conflictSet.has(ch)) btn.classList.add('conflict');
      const val = mapping[ch];
      btn.textContent = `${ch} = ${val === undefined ? '?' : val}`;
      btn.onclick = () => selectLetter(ch);
      chips.appendChild(btn);
    }
    board.appendChild(chips);

    // 0-9 keypad
    const keypad = document.createElement('div');
    keypad.className = 'cr-keypad';
    for (let d = 0; d <= 9; d++) {
      const k = document.createElement('button');
      k.type = 'button';
      k.className = `cr-key${usedDigits.has(d) ? ' used' : ''}`;
      k.textContent = String(d);
      k.onclick = () => assignDigit(d);
      keypad.appendChild(k);
    }
    const clr = document.createElement('button');
    clr.type = 'button';
    clr.className = 'cr-key clear-btn';
    clr.textContent = m.clear;
    clr.onclick = () => assignDigit(null);
    keypad.appendChild(clr);
    board.appendChild(keypad);

    root.appendChild(board);

    // Sidebar
    const side = document.createElement('div');
    side.className = 'cr-side';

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
      mapping = prev;
      hint = null;
      persist();
      renderView();
    };
    tools.appendChild(undoBtn);

    const hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.title = m.hint;
    hintBtn.innerHTML = '<svg><use href="#bulb"/></svg>';
    hintBtn.onclick = () => showHint(hint ? hint.stage + 1 : 0);
    tools.appendChild(hintBtn);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.title = m.reset;
    resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
    resetBtn.onclick = () => {
      history.push({ ...mapping });
      mapping = {};
      hint = null;
      persist();
      renderView();
    };
    tools.appendChild(resetBtn);

    cfgRow.appendChild(tools);
    topPanel.appendChild(cfgRow);

    const stats = document.createElement('div');
    stats.className = 'cl-stats';
    stats.innerHTML = `
      <div class="cl-stat-item"><b>${v.assignedCount}/${v.totalLetters}</b><span>${m.assignedStat}</span></div>
      <div class="cl-stat-item"><b>${v.conflictCount}</b><span>${m.conflictStat}</span></div>
      <time id="crTime">${formatTime(elapsed)}</time>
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
    if (v.solved) pEl.textContent = m.wonSub.replace('{time}', formatTime(elapsed));
    else if (v.leadZeroLetters.length > 0) pEl.textContent = m.leadZeroErr;
    else if (v.dupLetters.length > 0) pEl.textContent = m.dupErr;
    else if (v.sumMismatch) pEl.textContent = m.sumErr;
    else pEl.textContent = m.readySub;
    msgBox.appendChild(h2);
    msgBox.appendChild(pEl);
    msgPanel.appendChild(msgBox);

    if (hint) {
      const fb = document.createElement('div');
      fb.className = 'cl-feedback';
      fb.setAttribute('role', 'status');
      fb.textContent = Cryptarithm.hintPages(hint.proof, m)[hint.stage]!;
      msgPanel.appendChild(fb);
      if (hint.total > 1) {
        const apply = revealed ? () => assignDigit(revealed.digit) : undefined;
        msgPanel.appendChild(hintNavigation(hint.stage, hint.total, showHint, closeHint, apply));
      }
    }

    const prog = document.createElement('progress');
    prog.max = v.totalLetters;
    prog.value = v.assignedCount;
    msgPanel.appendChild(prog);

    const newBtn = document.createElement('button');
    newBtn.type = 'button';
    newBtn.className = 'primary';
    newBtn.innerHTML = `<svg><use href="#plus"/></svg><span>${m.newGame}</span>`;
    newBtn.onclick = () => {
      initFor(Cryptarithm.generate(puzzle.difficulty));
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
    id: 'cryptarithm', newGame: openSetupDialog,
    view: 'cryptarithmView',
    title: () => tx().title,
    category: () => t.catDeduction,
    description: () => tx().intro,
    preview: () => svgPreviewById('cryptarithm'),
    resumable,
    launch: (opts: LaunchOptions) => {
      const diff: Cryptarithm.Difficulty = opts.difficulty ?? puzzle.difficulty;
      if (opts.difficulty !== undefined || opts.seed !== undefined || opts.fresh) {
        initFor(Cryptarithm.generate(diff, opts.seed));
        persist();
      } else if (!selectedLetter) {
        if (!loadSave()) initFor(Cryptarithm.generate('easy'));
      }
    },
    render: () => {
      mounted = true;
      if (!selectedLetter) {
        if (!loadSave()) initFor(Cryptarithm.generate('easy'));
      }
      window.addEventListener('keydown', onKeyDown);
      renderView();
      startTimer();
    },
    leave: () => {
      mounted = false;
      hint = null;
      window.removeEventListener('keydown', onKeyDown);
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

registerBundle('cryptarithm', () => [cryptarithmGame()]);
