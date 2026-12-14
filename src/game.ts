function sudokuGame(): Game {
  const levels = ['easy','medium','hard'] as const;
  const root = get('#sudoku');
  const board = get('#board');
  const pad = get('#pad');
  const reason = get('#reason');
  const timer = get('#sudoku time');
  const key = 'sudoku.v1';
  let game = Session.restore(read(key)) ?? Session.fresh(1);
  let suggestion: Hint | null = null;
  let active = false;
  let last = performance.now();
  const persist = () => save(key, game);
  const level = () => difficultyOf(game.entry);
  const clockText = () => {
    const seconds = Math.floor(game.elapsed / 1000);
    return [Math.floor(seconds/60), seconds%60].map(n => String(n).padStart(2,'0')).join(':');
  };
  function tick() {
    const now = performance.now();
    if (!root.hidden && game.started && !game.won && !dialog.open && !document.hidden) {
      game.elapsed += now - last;
      timer.textContent = clockText();
    }
    last = now;
  }
  window.setInterval(tick, 500);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (active && document.hidden) persist();
  });
  window.addEventListener('pagehide', () => { if (active) persist(); });

  function locationText(i: number) {
    return t.at.replace('{r}', String(Sudoku.row(i)+1)).replace('{c}', String(Sudoku.col(i)+1));
  }

  const cells = Array.from({length: 81}, (_, i) => {
    const cell = document.createElement('button');
    cell.onclick = () => select(i);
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
  function select(i: number) {
    tick();
    suggestion = null;
    game.step.selected = i;
    game.started = true;
    render();
    persist();
  }
  function input(n: Cell, automatic = false) {
    tick();
    if (!game.input(n, automatic)) return;
    suggestion = null;
    tone(!n ? 310 : game.step.values[game.step.selected] === 0 ? 500 :
      game.solution[game.step.selected] !== n ? 185 : 630);
    render();
    persist();
    if (game.won) {
      tone(840, .13);
      modal(t.won);
      paragraph(t.time + '  ' + clockText() + ' · ' + t[levels[level()]]);
      paragraph(ratingText());
      action(t.newGame, chooseGame);
    }
  }

  function renderHint(h: Hint) {
    get('#reason b').textContent = t['group' in h ? 'hidden' : h.type];
    get('#reason strong').textContent = locationText(h.i);
    get('#reason p').textContent = t[`${h.type}Text`]
      .replaceAll('{n}', String(h.n))
      .replace('{g}', 'group' in h ? String(h.group) : '')
      .replace('{x}', h.type === 'trial' ? h.rejected.join(' / ') : '');
    button('apply').textContent = h.type === 'error' ? t.clear : t.fill.replace('{n}',String(h.n));
  }

  function render() {
    const { selected, notes, values } = game.step;
    label('board', t.board);
    label('difficulty', t.difficulty + ' · ' + t[levels[level()]]);
    label('pause', t.pause);
    label('dismiss', t.close);
    label('ratings', t.ratings + ' · ' + ratingText());
    get('#difficulty span').textContent = t[levels[level()]];
    timer.textContent = clockText();
    get('#se').textContent = game.entry[1].toFixed(1);
    get('#hd').textContent = String(game.entry[2]);
    get('#rp').textContent = game.entry[3].toFixed(2);
    for (const id of ['notes','autoNotes','undo','erase','hint','newGame','reset'] as const) get('#'+id+' span').textContent = t[id];
    button('autoNotes').title = t.autoHelp;
    button('autoNotes').disabled = notes.every((mask,i) => mask === Sudoku.candidateMask(values,i));
    for (const [i, cell] of cells.entries()) {
      const n = values[i];
      const fixed = game.clues[i];
      const classes = ['cell'];
      if (Sudoku.peers[selected]!.includes(i)) classes.push('peer');
      if (n && values[selected] === n) classes.push('match');
      if (selected === i) classes.push('selected');
      if (!fixed && n) classes.push(n === game.solution[i] ? 'entered' : 'bad');
      cell.className = classes.join(' ');
      cell.tabIndex = i === selected ? 0 : -1;
      cell.setAttribute('aria-pressed',String(i === selected));
      let description = n ? String(n) + (fixed ? ' ' + t.fixed : n === game.solution[i] ? '' : ' ' + t.error) : t.blank;
      if (notes[i]) {
        const marked = Sudoku.bits[notes[i]!]!;
        cell.innerHTML = '<span class="pencil">' + marked.map(num =>
          '<span style="grid-area:'+ (1+Math.floor((num-1)/3)) + '/' + (1+(num-1)%3) +'">'+num+'</span>'
        ).join('')+'</span>';
        description = t.notes + ' ' + marked.join(', ');
      } else cell.textContent = n ? String(n) : '';
      cell.setAttribute('aria-label', locationText(i) + ' · ' + description);
    }
    for (const n of Sudoku.digits) {
      const el = keys[n-1]!;
      const count = 9 - values.filter((v, i) => v === n && v === game.solution[i]).length;
      el.querySelector('small')!.textContent = String(count);
      el.setAttribute('aria-label', n + ' · ' + t.left + ' ' + count);
      el.classList.toggle('marked', game.pencil && !!(notes[selected]! & (1<<n)));
      el.disabled = game.won || (!count && !game.pencil);
    }
    pad.classList.toggle('notes',game.pencil);
    button('undo').disabled = !game.history.length;
    button('erase').disabled = !!game.clues[selected] || !(values[selected] || notes[selected]) || game.won;
    button('hint').disabled = button('notes').disabled = button('pause').disabled = game.won;
    button('notes').setAttribute('aria-pressed',String(game.pencil));
    button('hint').setAttribute('aria-pressed',String(!!suggestion));
    reason.hidden = !suggestion;
    pad.hidden = !!suggestion;
    if (suggestion) renderHint(suggestion);
  }

  function ratingText() {
    const [,se,hd,rp] = game.entry;
    return 'SE ' + se.toFixed(1) + ' · HoDoKu ' + hd + ' · ratepuzzle ' + rp;
  }
  function showSeed() {
    const row = document.createElement('div');
    row.className = 'current-seed';
    const code = document.createElement('code');
    code.textContent = game.seed;
    row.append(t.currentSeed, code);
    content.append(row);
  }
  function startPuzzle(next: Session) {
    game = next;
    suggestion = null;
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
    for (const title of [t.difficulty, 'SE', 'HoDoKu', 'ratepuzzle']) {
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
    const options = candidates.map((_,i) => {
      const el = document.createElement('button');
      el.onclick = () => selectPuzzle(visibleChoice(i));
      ratings.append(el);
      return el;
    });
    function selectPuzzle(puzzle: Session, editing = false) {
      next = puzzle;
      if (!editing) field.value = puzzle.seed;
      field.placeholder = puzzle.seed;
      options.forEach((el, i) => {
        const choice = visibleChoice(i);
        const [,se,hd,rp] = choice.entry;
        el.setAttribute('aria-pressed', String(next === choice));
        el.replaceChildren();
        for (const value of [t[levels[difficultyOf(choice.entry)]], se.toFixed(1), hd, rp]) {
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
    field.oninput = () => {
      const entered = Session.fromSeed(field.value);
      selectPuzzle(entered ?? candidates[difficultyOf(next.entry)]!, true);
    };
    if (game.history.length && !game.won) paragraph(t.confirm);
    const start = action(t.start, () => startPuzzle(next));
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
  button('ratings').onclick = () => {
    modal(t.ratings);
    showSeed();
    paragraph(ratingText());
    paragraph(t.scoring);
  };
  button('pause').onclick = () => {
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
    if (!game.autoNotes()) return;
    suggestion = null;
    tone(540);
    render();
    persist();
  };
  button('hint').onclick = () => {
    suggestion = suggestion ? null : Sudoku.hint(game.step.values, game.solution, game.step.selected);
    if (suggestion) {
      game.step.selected = suggestion.i;
      game.started = true;
    }
    render(); persist();
  };
  button('dismiss').onclick = () => { suggestion = null; render(); };
  button('apply').onclick = () => {
    if (suggestion) input(suggestion.type === 'error' ? 0 : suggestion.n, true);
  };
  button('undo').onclick = () => {
    suggestion = null;
    game.undo();
    render(); persist();
  };
  button('erase').onclick = () => input(0);
  document.addEventListener('keydown', event => {
    if (root.hidden || dialog.open || event.altKey || event.isComposing) return;
    const k = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && (k !== 'z' || event.shiftKey)) return;
    const i = game.step.selected;
    const digit = Sudoku.digits.find(n => String(n) === k);
    if (k.startsWith('arrow')) {
      const offset = k === 'arrowup' ? -9 : k === 'arrowdown' ? 9 : k === 'arrowleft' ? -1 : 1;
      select((i+offset+81)%81);
      cells[game.step.selected]!.focus();
    } else if (digit) input(digit);
    else if (k === 'delete' || k === 'backspace' || k === '0') input(0);
    else if (k === 'z') button('undo').click();
    else if (k === 'n') button('notes').click();
    else if (k === 'h') button('hint').click();
    else if (k === 'escape' && suggestion) button('dismiss').click();
    else if (k === ' ' && (!event.target || !(event.target instanceof HTMLButtonElement) ||
      board.contains(event.target) || !event.target.matches(':focus-visible'))) button('pause').click();
    else return;
    event.preventDefault();
  });

  function preview() {
    const sample = document.createElement('div');
    sample.className = 'preview';
    sample.setAttribute('aria-hidden','true');
    const puzzle = game.started && !game.won ? game.step.values : bank[0]![0].split('').map(Number);
    puzzle.forEach((n,i) => {
      const cell = document.createElement('span');
      cell.className = 'cell' + (i === 40 ? ' selected' : Sudoku.peers[40]!.includes(i) ? ' peer' : '');
      cell.textContent = n ? String(n) : '';
      sample.append(cell);
    });
    return sample;
  }
  return {
    id: 'sudoku', title: () => t.title, category: () => t.category, description: () => t.intro,
    resumable: () => game.started && !game.won, preview,
    render: () => {
      if (!active && game.won) { game = Session.fresh(level(),game.entry); persist(); }
      active = true;
      last = performance.now();
      render();
    },
    leave: () => { tick(); active = false; persist(); },
    help: () => {
      modal(t.help);
      [t.rules,t.pencil,t.autoHelp,t.scoring,t.keys].forEach(paragraph);
    }
  };
}
