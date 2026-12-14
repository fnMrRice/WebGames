const cryptarithmGame = (): Game => {
  const SAVE_KEY = 'puzzle.cryptarithm.v1';

  let puzzle: Cryptarithm.CryptarithmPuzzle = Cryptarithm.generate('easy');
  let mapping: Record<string, number> = {};
  let history: Record<string, number>[] = [];
  let selectedLetter = '';
  let elapsed = 0;
  let hintLetter = '';
  let banner: string | null = null;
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
    hintLetter = '';
    banner = null;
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
    hintLetter = '';
    banner = null;
    return true;
  }

  function persist() {
    save(SAVE_KEY, { difficulty: puzzle.difficulty, seed: puzzle.seed, mapping, elapsed });
  }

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
      elapsed += Math.min(2000, now - lastTick);
      lastTick = now;
      const el = document.getElementById('crTime');
      if (el) el.textContent = formatTime(elapsed);
    }, 500);
  }

  function stopTimer() {
    if (timerHandle) {
      window.clearInterval(timerHandle);
      timerHandle = 0;
    }
  }

  function assignDigit(digit: number | null) {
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
    hintLetter = '';
    banner = null;
    persist();
    renderView();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!mounted) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      assignDigit(Number(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      assignDigit(null);
    } else if (e.key.length === 1) {
      const up = e.key.toUpperCase();
      if (puzzle.letters.includes(up)) {
        selectedLetter = up;
        renderView();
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
        if (ch === selectedLetter) tile.classList.add('selected');
        if (conflictSet.has(ch)) tile.classList.add('conflict');
        if (ch === hintLetter) tile.classList.add('hinted');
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
        tile.onclick = () => {
          selectedLetter = ch;
          renderView();
        };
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
      if (ch === selectedLetter) btn.classList.add('selected');
      if (conflictSet.has(ch)) btn.classList.add('conflict');
      const val = mapping[ch];
      btn.textContent = `${ch} = ${val === undefined ? '?' : val}`;
      btn.onclick = () => {
        selectedLetter = ch;
        renderView();
      };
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
      mapping = prev;
      hintLetter = '';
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
      const h = Cryptarithm.getHint(puzzle, mapping);
      if (!h) return;
      selectedLetter = h.letter;
      hintLetter = h.letter;
      banner = m.hintMsg.replace('{letter}', h.letter).replace('{digit}', String(h.digit));
      renderView();
    };
    tools.appendChild(hintBtn);

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.title = m.reset;
    resetBtn.innerHTML = '<svg><use href="#restart"/></svg>';
    resetBtn.onclick = () => {
      history.push({ ...mapping });
      mapping = {};
      hintLetter = '';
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

    if (banner) {
      const fb = document.createElement('div');
      fb.className = 'cl-feedback';
      fb.textContent = banner;
      msgPanel.appendChild(fb);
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
  }

  return {
    id: 'cryptarithm',
    view: 'cryptarithmView',
    title: () => tx().title,
    category: () => t.catNumbers,
    description: () => tx().intro,
    preview: () => {
      const wrap = document.createElement('div');
      wrap.className = 'pz-preview-wrap';
      wrap.innerHTML = `<svg viewBox="0 0 120 120" class="pz-preview" aria-hidden="true">
        <rect x="10" y="10" width="100" height="100" rx="10" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <g font-family="ui-monospace,monospace" font-weight="800" font-size="16" text-anchor="end">
          <text x="98" y="39" fill="var(--ink)">SEND</text>
          <text x="98" y="62" fill="var(--accent)">+MORE</text>
          <line x1="22" y1="71" x2="100" y2="71" stroke="var(--ink)" stroke-width="2.4"/>
          <text x="98" y="94" fill="var(--ink)">MONEY</text>
        </g>
      </svg>`;
      return wrap;
    },
    resumable: () => {
      if (loadSave()) return Object.keys(mapping).length > 0;
      initFor(Cryptarithm.generate('easy'));
      return false;
    },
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
