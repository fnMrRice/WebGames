// Draw the same boundaries on the live board and the lobby thumbnail.
function drawRegions(target: HTMLElement, regions: string | undefined) {
  if (target.dataset.regions === regions) return;
  target.querySelector('.region-lines')?.remove();
  target.classList.toggle('jigsaw', !!regions);
  if (!regions) {
    delete target.dataset.regions;
    return;
  }
  target.dataset.regions = regions;
  let lines = '';
  for (let i = 0; i < 81; i++) {
    const x = Sudoku.col(i), y = Sudoku.row(i);
    if (x < 8 && regions[i] !== regions[i+1]) lines += `M${x+1} ${y}v1`;
    if (y < 8 && regions[i] !== regions[i+9]) lines += `M${x} ${y+1}h1`;
  }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'region-lines');
  svg.setAttribute('viewBox', '0 0 9 9');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', lines);
  svg.append(path);
  target.append(svg);
}

function watchSudokuSeed(field: HTMLInputElement, update: (value: string) => void) {
  let timer: number | undefined;
  let composing = false;
  const cancel = () => {
    window.clearTimeout(timer);
    timer = undefined;
  };
  const flush = () => {
    if (timer === undefined || composing) return;
    cancel();
    if (field.isConnected && dialog.open) update(field.value);
  };
  const schedule = () => {
    cancel();
    if (!composing) timer = window.setTimeout(flush, 200);
  };
  field.addEventListener('compositionstart', () => { composing = true; cancel(); });
  field.addEventListener('compositionend', () => { composing = false; schedule(); });
  field.oninput = event => { if (!('isComposing' in event && event.isComposing)) schedule(); };
  dialog.addEventListener('close', cancel, { once: true });
  return { cancel, flush };
}

function sudokuGames(): Game[] {
  const standings = sudokuStandings();
  const levels = ['easy','medium','hard'] as const;
  const root = get('#sudoku');
  const board = get('#board');
  const pad = get('#pad');
  const colorsBar = get('#colors');
  const reason = get('#reason');
  const timer = get('#sudoku time');
  const variants = ['sudoku', 'jigsaw'] as const;
  function loadGame(id: Variant) {
    return Session.restore(read(id + '.v2'), id) ?? Session.fresh(1, undefined, id);
  }
  const sessions: Partial<Record<Variant, Session>> = {};
  const sessionFor = (id: Variant) => sessions[id] ??= loadGame(id);
  function lastLevel(id: Variant): Level {
    const current = sessions[id];
    if (current) return difficultyOf(current.entry);
    const saved = read(id + '.v2');
    // seededEntry only accepts puzzles matching the level encoded by the seed.
    return isObject(saved) && typeof saved.seed === 'string' && saved.seed.trim()
      ? seedLevel(sudokuHash(saved.seed)) : 1;
  }
  let variant: Variant = 'sudoku';
  let game: Session;
  let suggestion: Deduction | null = null;
  let alternatives: Deduction[] = [];
  let stage = 0;
  let highlightedNote: Cell = 0;
  let lastNoteClick: { i: number; note: Digit; at: number } | null = null;
  function selectedCell() {
    return suggestion && suggestion.type !== 'elimination' && stage === 2 ? suggestion.i : game.step.selected;
  }
  let active = false;
  let last = performance.now();
  const persist = () => save(variant + '.v2', game);
  const level = () => difficultyOf(game.entry);
  const clockText = () => formatDuration(game.elapsed);
  function tick() {
    const now = performance.now();
    if (active && !root.hidden && !root.inert && game.started && !game.won && !dialog.open && !document.hidden) {
      game.elapsed += now - last;
      displayTime(timer, clockText());
    }
    last = now;
  }
  window.setInterval(tick, 500);
  dialog.addEventListener('beforetoggle', tick);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (active && document.hidden) persist();
  });
  window.addEventListener('pagehide', () => { if (active) persist(); });

  function locationText(i: number) {
    const at = t.at.replace('{r}', String(Sudoku.row(i)+1)).replace('{c}', String(Sudoku.col(i)+1));
    return variant === 'sudoku' ? at : at + ' · ' + t.region.replace('{g}', String(game.rules.box(i)+1));
  }

  const cells = Array.from({length: 81}, (_, i) => {
    const cell = document.createElement('button');
    cell.onclick = event => {
      const noteEl = (event.target as Element | null)?.closest<HTMLElement>('[data-note]');
      const note = noteEl ? Number(noteEl.dataset.note) as Cell : 0;
      select(i, note);
    };
    board.append(cell);
    return cell;
  });
  const keys = Sudoku.digits.map(n => {
    const el = document.createElement('button');
    el.innerHTML = n + '<small></small>';
    el.onclick = () => input(n);
    pad.append(el);
    return el;
  });
  const colorKeys = ['colorAmber', 'colorBlue', 'colorPink', 'colorGreen', 'colorPurple', 'colorOrange'] as const;
  const colorSwatches = colorKeys.map((_, idx) => {
    const color = idx + 1;
    const el = document.createElement('button');
    el.className = 'color-swatch mark-' + color;
    el.onclick = () => paintCell(game.colorAt(selectedCell()) === color ? 0 : color);
    colorsBar.append(el);
    return el;
  });
  const clearColorBtn = document.createElement('button');
  clearColorBtn.className = 'color-clear';
  clearColorBtn.innerHTML = '<svg><use href="#cross"/></svg>';
  clearColorBtn.onclick = () => paintCell(0);
  const clearAllColorsBtn = document.createElement('button');
  clearAllColorsBtn.className = 'color-clear-all';
  clearAllColorsBtn.onclick = () => {
    tick();
    if (!game.clearColors()) return;
    suggestion = null;
    tone(310);
    render();
    persist();
  };
  colorsBar.append(clearColorBtn, clearAllColorsBtn);
  function paintCell(color: number) {
    tick();
    if (!game.setColor(color, selectedCell())) return;
    suggestion = null;
    tone(color ? 520 : 310);
    render();
    persist();
  }
  function select(i: number, note: Cell = 0) {
    tick();
    const hadHint = !!suggestion;
    suggestion = null;
    const validNote: Cell = note && !game.step.values[i] && (game.step.notes[i]! & (1 << note)) ? note : 0;
    const now = performance.now();
    if (!hadHint && validNote && lastNoteClick && lastNoteClick.i === i && lastNoteClick.note === validNote && now - lastNoteClick.at <= 400) {
      lastNoteClick = null;
      highlightedNote = 0;
      game.step.selected = i;
      input(validNote, false, true);
      return;
    }
    lastNoteClick = validNote ? { i, note: validNote, at: now } : null;
    highlightedNote = !hadHint && game.step.selected === i && validNote && highlightedNote === validNote ? 0 : validNote;
    game.step.selected = i;
    game.started = true;
    render();
    persist();
  }
  function input(n: Cell, automatic = false, forceValue = false) {
    tick();
    lastNoteClick = null;
    const previous = game.step.selected;
    game.step.selected = selectedCell();
    if (!game.input(n, automatic, forceValue)) {
      game.step.selected = previous;
      return;
    }
    suggestion = null;
    tone(!n ? 310 : game.step.values[game.step.selected] === 0 ? 500 :
      game.solution[game.step.selected] !== n ? 185 : 630);
    const finish = game.won ? standings.finish(game) : undefined;
    render();
    persist();
    if (game.won) {
      tone(840, .13);
      modal(t.won);
      const rank = finish?.rank ? ' · ' + t.rank + ' #' + finish.rank : '';
      const result = game.imported ? t.importedWin : game.assisted ? t.aidedWin : t.clearWin;
      paragraph(result + ' · ' + t[levels[level()]] + rank);
      paragraph(t.time + '  ' + formatDuration(game.elapsed,true));
      showSeed();
      paragraph(ratingText());
      action(t.standings, () => standings.show(game)).className = 'cancel-reset';
      action(t.newGame, chooseGame);
    }
  }

  function renderHint(frame: ReturnType<typeof hintFrame>) {
    const tr = hintLanguage(t);
    get('#reason b').textContent = frame.name;
    get('#reason small').textContent = (stage+1) + ' / ' + frame.steps;
    get('#reason strong').textContent = frame.heading;
    get('#reason p').textContent = frame.explanation;
    get('.hint-detail').scrollTop = 0;
    button('switchHint').hidden = stage !== 0 || alternatives.length < 2;
    button('switchHint').textContent = tr(hintLabels.choose);
    button('hintBack').hidden = stage === 0;
    button('hintBack').textContent = tr(hintLabels.back);
    button('advance').hidden = !frame.next;
    button('advance').textContent = frame.next;
    button('apply').hidden = !frame.apply;
    button('apply').textContent = frame.apply;
  }

  function render() {
    const { notes, values } = game.step;
    const selected = selectedCell();
    if (highlightedNote && (values[selected] || !(notes[selected]! & (1 << highlightedNote)))) {
      highlightedNote = 0;
    }
    const activeDigit: Cell = values[selected] || highlightedNote;
    const frame = suggestion && hintFrame(suggestion,stage,t,locationText);
    const pattern = frame?.pattern;
    drawRegions(board, game.entry[4]);
    board.setAttribute('aria-label', variant === 'jigsaw' ? t.jigsaw : t.board);
    label('difficulty', t.difficulty + ' · ' + t[levels[level()]]);
    label('pause', t.pause);
    const difficulty = t[levels[level()]];
    roundControls(root, {
      level: difficulty, time: clockText(), finished: game.won,
      newGame: chooseGame,
      sync: () => { last = performance.now(); },
      restart: () => startPuzzle(game.reset()),
      details: () => roundDetails(difficulty, '', chooseGame, () => {
        showSeed();
        paragraph(ratingText());
        paragraph(t.scoring);
      }),
    });
    label('records', t.standings);
    get('#records span').textContent = t.records;
    button('records').classList.toggle('assisted', game.assisted);
    label('dismiss', t.close);
    label('ratings', t.ratings + ' · ' + ratingText());
    get('#difficulty span').textContent = t[levels[level()]];
    displayTime(timer, clockText());
    const names = ratingNames();
    const scores = ratingValues(game.entry);
    const stats = get('#ratings');
    stats.replaceChildren(...names.map((name,i) => {
      const column = document.createElement('span');
      const value = document.createElement('b');
      value.textContent = scores[i]!;
      column.append(name,value);
      return column;
    }));
    for (const id of ['notes','autoNotes','undo','erase','hint','newGame','reset'] as const) get('#'+id+' span').textContent = t[id];
    button('autoNotes').title = t.autoHelp;
    button('autoNotes').disabled = notes.every((mask,i) => mask === game.candidateMask(i));
    const remaining = new Uint8Array(10).fill(9);
    values.forEach((n, i) => {
      if (n && n === game.solution[i]) remaining[n]!--;
    });
    for (const [i, cell] of cells.entries()) {
      const n = values[i];
      const fixed = game.clues[i];
      const classes = ['cell'];
      const main = pattern?.primary.includes(i), other = pattern?.secondary.includes(i);
      const removed = pattern?.removals.filter(r => r.i === i).map(r => r.n) ?? [];
      if (main) classes.push('hint-main');
      if (other) classes.push('hint-other');
      if (removed.length) classes.push('hint-remove');
      if (variant === 'jigsaw') {
        classes.push('region-' + game.rules.box(i));
        if (game.rules.box(i) === game.rules.box(selected)) classes.push('same-region');
      }
      const markColor = game.colorAt(i);
      if (!pattern && markColor) classes.push('cell-marked', 'mark-' + markColor);
      if (!pattern && game.rules.peers[selected]!.includes(i)) classes.push('peer');
      if (!pattern && n && activeDigit === n) classes.push('match');
      if (!pattern && selected === i) classes.push('selected');
      if (!fixed && n) classes.push(n === game.solution[i] ? 'entered' : 'bad');
      if (n && remaining[n] === 0) classes.push('digit-complete');
      cell.className = classes.join(' ');
      cell.tabIndex = i === selected ? 0 : -1;
      cell.setAttribute('aria-pressed',String(i === selected));
      let description = n ? String(n) + (fixed ? ' ' + t.fixed : n === game.solution[i] ? '' : ' ' + t.error) : t.blank;
      const display = pattern && (main || other || removed.length) ? pattern.candidates[i]! : notes[i]!;
      if (display) {
        const marked = Sudoku.bits[display]!;
        cell.innerHTML = '<span class="pencil">' + marked.map(num => {
          const mark = removed.includes(num) ? 'strike' :
            (main || other) && pattern?.digits.includes(num) ? 'focus-digit' :
            !pattern && activeDigit === num ? 'match-digit' : '';
          return '<span class="'+mark+'" data-note="'+num+'" style="grid-area:'+ (1+Math.floor((num-1)/3)) + '/' + (1+(num-1)%3) +'">'+num+'</span>';
        }).join('')+'</span>';
        description = t.notes + ' ' + marked.join(', ');
        if (removed.length) description += ' · ' + hintLanguage(t)(hintLabels.remove) + ' ' + removed.join(', ');
      } else cell.textContent = n ? String(n) : '';
      cell.setAttribute('aria-label', locationText(i) + ' · ' + description);
    }
    for (const n of Sudoku.digits) {
      const el = keys[n-1]!;
      const count = remaining[n]!;
      el.classList.toggle('digit-complete', count === 0);
      el.querySelector('small')!.textContent = String(count);
      el.setAttribute('aria-label', n + ' · ' + t.left + ' ' + count);
      el.classList.toggle('marked', game.pencil && !!(notes[selected]! & (1<<n)));
      el.disabled = game.won || (!count && !game.pencil);
    }
    const selectedColor = game.colorAt(selected);
    colorsBar.setAttribute('aria-label', t.cellColor);
    colorSwatches.forEach((el, idx) => {
      const color = idx + 1;
      const name = t[colorKeys[idx]!];
      el.setAttribute('aria-label', name);
      el.title = name;
      el.setAttribute('aria-pressed', String(selectedColor === color));
      el.disabled = game.won;
    });
    clearColorBtn.setAttribute('aria-label', t.clearCellColor);
    clearColorBtn.title = t.clearCellColor;
    clearColorBtn.disabled = game.won || !selectedColor;
    clearAllColorsBtn.textContent = t.clearAllColors;
    clearAllColorsBtn.setAttribute('aria-label', t.clearAllColors);
    clearAllColorsBtn.title = t.clearAllColors;
    clearAllColorsBtn.disabled = game.won || !game.hasColors();
    colorsBar.hidden = !!suggestion;
    pad.classList.toggle('notes',game.pencil);
    button('undo').disabled = !game.history.length;
    button('erase').disabled = !!game.clues[selected] || !(values[selected] || notes[selected]) || game.won;
    button('hint').disabled = button('notes').disabled = button('pause').disabled = game.won;
    button('notes').setAttribute('aria-pressed',String(game.pencil));
    button('hint').setAttribute('aria-pressed',String(!!suggestion));
    reason.hidden = !suggestion;
    pad.hidden = !!suggestion;
    if (frame) renderHint(frame);
  }

  function ratingNames() {
    return [t.singlesCount,t.hiddenCount,t.trialsCount];
  }
  function ratingValues(entry: Entry) {
    return [String(entry[1]), String(entry[2]), String(entry[3])];
  }
  function ratingText() {
    const scores = ratingValues(game.entry);
    return ratingNames().map((name,i) => name + ' ' + scores[i]).join(' · ');
  }
  function buildProgressUrl() {
    const url = new URL(location.href);
    url.hash = '';
    url.search = '';
    url.searchParams.set('game', variant);
    url.searchParams.set('seed', game.seed);
    url.searchParams.set('state', game.encodeProgress());
    return url.toString();
  }
  function showSeed() {
    const row = document.createElement('div');
    row.className = 'current-seed';
    const code = document.createElement('code');
    code.textContent = game.seed;
    row.append(t.currentSeed, code);
    if (!game.won) {
      const copyBtn = document.createElement('button');
      copyBtn.className = 'copy-progress';
      copyBtn.textContent = t.copyProgress;
      copyBtn.onclick = () => {
        const link = buildProgressUrl();
        const done = () => {
          copyBtn.textContent = t.copied;
          window.setTimeout(() => { copyBtn.textContent = t.copyProgress; }, 1600);
        };
        if (navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(link).then(done, () => { prompt(t.copyProgress, link); });
        } else {
          prompt(t.copyProgress, link);
        }
      };
      row.append(copyBtn);
    }
    content.append(row);
  }
  function startPuzzle(next: Session) {
    if (root.inert) pauseRound(root, false);
    game = sessions[variant] = next;
    suggestion = null;
    highlightedNote = 0;
    lastNoteClick = null;
    last = performance.now();
    closeModal();
    render();
    persist();
  }
  function chooseGame() {
    modal(t.newGame);
    showSeed();
    const candidates = ([0,1,2] as const).map(i => Session.fresh(i, game.entry));
    const ratings = document.createElement('div');
    ratings.className = 'puzzle-options';
    const header = document.createElement('div');
    for (const title of [t.difficulty, ...ratingNames()]) {
      const label = document.createElement('span');
      label.textContent = title;
      header.append(label);
    }
    ratings.append(header);
    content.append(ratings);
    let next = candidates[level()]!;
    const visibleChoice = (i: number) => difficultyOf(next.entry) === i ? next : candidates[i]!;
    const field = document.createElement('input');
    field.id = 'seed';
    field.type = 'text';
    field.autocomplete = 'off';
    field.spellcheck = false;
    field.autocapitalize = 'off';
    field.onfocus = () => field.select();
    const pending = watchSudokuSeed(field, value => {
      const entered = Session.fromSeed(value, variant);
      selectPuzzle(entered ?? candidates[difficultyOf(next.entry)]!, true);
    });
    const options = candidates.map((_,i) => {
      const el = document.createElement('button');
      el.onclick = () => selectPuzzle(visibleChoice(i));
      ratings.append(el);
      return el;
    });
    function selectPuzzle(puzzle: Session, editing = false) {
      next = puzzle;
      if (!editing) {
        pending.cancel();
        field.value = puzzle.seed;
      }
      field.placeholder = puzzle.seed;
      options.forEach((el, i) => {
        const choice = visibleChoice(i);
        el.setAttribute('aria-pressed', String(next === choice));
        el.replaceChildren();
        for (const value of [t[levels[difficultyOf(choice.entry)]], ...ratingValues(choice.entry)]) {
          const span = document.createElement('span');
          span.textContent = String(value);
          el.append(span);
        }
      });
    }
    selectPuzzle(next);
    const seedRow = document.createElement('div');
    seedRow.className = 'seed-row';
    const caption = document.createElement('label');
    caption.htmlFor = field.id;
    caption.textContent = t.seed;
    const shuffle = document.createElement('button');
    shuffle.textContent = t.shuffle;
    shuffle.onclick = () => {
      const index = difficultyOf(next.entry);
      for (const i of [0,1,2] as const) candidates[i] = Session.fresh(i, visibleChoice(i).entry);
      selectPuzzle(candidates[index]!);
    };
    seedRow.append(caption, field, shuffle);
    content.append(seedRow);
    const help = document.createElement('small');
    help.id = 'seed-help';
    help.textContent = t.seedHelp;
    field.setAttribute('aria-describedby', help.id);
    content.append(help);
    if (game.history.length && !game.won) paragraph(t.confirm);
    const start = action(t.start, () => { pending.flush(); startPuzzle(next); });
    field.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) start.click();
    };
  }
  button('newGame').onclick = button('difficulty').onclick = chooseGame;
  button('reset').onclick = () => {
    modal(t.restart);
    showSeed();
    paragraph(t.resetHelp);
    action(t.restart, () => startPuzzle(game.reset()));
    const cancel = action(t.cancel, closeModal);
    cancel.className = 'cancel-reset';
  };
  button('records').onclick = () => standings.show(game);
  button('ratings').onclick = () => {
    modal(t.ratings);
    showSeed();
    paragraph(ratingText());
    paragraph(t.scoring);
  };
  button('pause').onclick = () => {
    if (portrait.matches) return button('roundTimer').click();
    modal(t.paused, true);
    paragraph(t.time + '  ' + clockText());
    action(t.resume, closeModal);
  };
  button('notes').onclick = () => {
    suggestion = null;
    game.pencil = !game.pencil;
    render(); persist();
  };
  button('autoNotes').onclick = () => {
    tick();
    if (!game.autoNotes(standings.autoAssist())) return;
    suggestion = null;
    tone(540);
    render();
    persist();
  };
  button('hint').onclick = button('advance').onclick = () => {
    if (!suggestion) {
      tick();
      alternatives = game.requestHints();
      persist();
      suggestion = alternatives[0] ?? null;
      stage = 0;
    } else if (stage + 1 < hintSteps(suggestion)) stage++;
    else return;
    render();
  };
  button('switchHint').onclick = () => {
    const tr = hintLanguage(t);
    modal(tr(hintLabels.choose));
    for (const h of alternatives) {
      action(tr(hintNames[methodOf(h)]), () => {
        suggestion = h;
        stage = 0;
        closeModal();
        render();
      }, h === suggestion);
    }
  };
  button('hintBack').onclick = () => {
    if (stage > 0) stage--;
    render();
  };
  button('dismiss').onclick = () => { suggestion = null; render(); };
  button('apply').onclick = () => {
    if (!suggestion || stage + 1 !== hintSteps(suggestion)) return;
    if (suggestion.type !== 'elimination') {
      input(suggestion.type === 'error' ? 0 : suggestion.n, true);
      return;
    }
    tick();
    if (game.applyElimination(suggestion)) {
      suggestion = null;
      tone(540);
      render();
      persist();
    }
  };
  button('undo').onclick = () => {
    suggestion = null;
    game.undo();
    render(); persist();
  };
  button('erase').onclick = () => input(0);
  document.addEventListener('keydown', event => {
    if (!active) return;
    if (root.inert && event.key === ' ' && !dialog.open && !event.repeat) {
      event.preventDefault();
      button('roundTimer').click();
      return;
    }
    if (root.hidden || root.inert || dialog.open || event.altKey || event.isComposing) return;
    const k = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && (k !== 'z' || event.shiftKey)) return;
    const i = selectedCell();
    const digit = Sudoku.digits.find(n => String(n) === k);
    if (k.startsWith('arrow')) {
      const offset = k === 'arrowup' ? -9 : k === 'arrowdown' ? 9 : k === 'arrowleft' ? -1 : 1;
      select((i+offset+81)%81);
      cells[game.step.selected]!.focus();
    } else if (digit) input(digit);
    else if (k === 'delete' || k === 'backspace' || k === '0') input(0);
    else if (k === 'z') button('undo').click();
    else if (k === 'n') button('notes').click();
    else if (k === 'h' && !event.repeat) button('hint').click();
    else if (k === 'escape' && suggestion) button('dismiss').click();
    else if (k === ' ' && (!event.target || !(event.target instanceof HTMLButtonElement) ||
      board.contains(event.target) || !event.target.matches(':focus-visible'))) button('pause').click();
    else return;
    event.preventDefault();
  });

  function preview(session: Session) {
    const sample = document.createElement('div');
    sample.className = 'preview';
    sample.setAttribute('aria-hidden','true');
    const puzzle = session.won ? session.clues : session.step.values;
    const map = session.entry[4];
    puzzle.forEach((n,i) => {
      const cell = document.createElement('span');
      cell.className = map ? 'cell region-' + map[i] :
        'cell' + (i === 40 ? ' selected' : Sudoku.peers[40]!.includes(i) ? ' peer' : '');
      cell.textContent = n ? String(n) : '';
      sample.append(cell);
    });
    drawRegions(sample, map);
    return sample;
  }
  return variants.map(id => ({
    id, view: 'sudoku', newGame: chooseGame, title: () => id === 'jigsaw' ? t.jigsaw : t.title, category: () => t.category,
    description: () => id === 'jigsaw' ? t.jigsawIntro : t.intro,
    resumable: () => sessions[id]?.resumable ?? hasSavedProgress(id + '.v2'),
    preview: () => sessions[id] ? preview(sessions[id]) : svgPreviewById(id),
    launch: (opts: LaunchOptions) => {
      const diffMap: Record<LaunchDifficulty, Level> = { easy: 0, medium: 1, hard: 2 };
      const diff = () => opts.difficulty ? diffMap[opts.difficulty] : lastLevel(id);
      const shouldReset = opts.seed !== undefined || opts.difficulty !== undefined || opts.fresh;
      const next = opts.seed
        ? (Session.fromSeed(opts.seed, id) ?? Session.fresh(diff(), undefined, id))
        : shouldReset
          ? Session.fresh(diff(), undefined, id)
          : sessionFor(id);
      if (opts.seed && opts.state) {
        next.applyProgress(opts.state);
      }
      if (opts.notes) next.autoNotes(standings.autoAssist());
      sessions[id] = next;
      if (variant === id) game = next;
      suggestion = null;
      highlightedNote = 0;
      lastNoteClick = null;
      save(id + '.v2', next);
    },
    render: () => {
      variant = id;
      game = sessionFor(id);
      highlightedNote = 0;
      lastNoteClick = null;
      if (!active && game.won) { game = sessions[id] = Session.fresh(level(),game.entry); persist(); }
      active = true;
      last = performance.now();
      render();
    },
    leave: () => { tick(); active = false; suggestion = null; highlightedNote = 0; lastNoteClick = null; persist(); },
    help: () => {
      modal(t.help);
      const jigsaw = id === 'jigsaw';
      [jigsaw ? t.jigsawRules : t.rules,t.pencil,t.autoHelp,hintLanguage(t)(hintLabels.help),t.scoring,t.keys].forEach(paragraph);
    }
  }));
}

registerBundle('sudoku', sudokuGames);
