function sudokuStandings() {
  const storageKey = 'sudoku.records.v1';
  let records = SudokuRecords.restore(read(storageKey));
  const persist = () => save(storageKey, records);
  window.addEventListener('storage', e => {
    if (e.key === 'mountain.' + storageKey) records = SudokuRecords.restore(read(storageKey));
  });

  function settings(back: () => void) {
    modal(t.recordSettings);
    const form = document.createElement('form');
    form.className = 'record-settings';
    const flag = document.createElement('input');
    flag.type = 'checkbox';
    flag.checked = records.autoAssist;
    const toggle = document.createElement('label');
    toggle.append(t.autoAssist,flag);
    const help = document.createElement('small');
    help.textContent = t.assistRule;
    const limit = document.createElement('input');
    limit.type = 'number';
    limit.min = '1';
    limit.max = '100';
    limit.required = true;
    limit.inputMode = 'numeric';
    limit.value = String(records.capacity);
    const capacity = document.createElement('label');
    capacity.append(t.keepBest,limit);
    const note = document.createElement('small');
    note.textContent = t.limitHelp;
    const submit = document.createElement('button');
    submit.className = 'primary';
    submit.textContent = t.saveRecords;
    form.append(toggle,help,capacity,note,submit);
    form.onsubmit = e => {
      e.preventDefault();
      if (!records.setCapacity(limit.valueAsNumber)) return;
      records.autoAssist = flag.checked;
      persist();
      back();
    };
    content.append(form);
    action(t.cancel,back).className = 'cancel-reset';
  }

  function show(game: Session, level = difficultyOf(game.entry), assisted = game.assisted) {
    const variant = variantOf(game.entry);
    modal(t.standings);
    const header = document.createElement('div');
    header.className = 'row record-header';
    const options = document.createElement('button');
    options.innerHTML = '<svg><use href="#sliders"/></svg>';
    options.append(t.recordSettings);
    options.onclick = () => settings(() => show(game,level,assisted));
    header.append(variant === 'sudoku' ? t.title : t.jigsaw,options);
    content.append(header);
    function filters<T extends number | boolean>(items: readonly T[], current: T,
        name: (item: T) => string, select: (item: T) => void) {
      const group = document.createElement('div');
      group.className = 'record-filter';
      for (const item of items) {
        const choice = document.createElement('button');
        choice.textContent = name(item);
        choice.setAttribute('aria-pressed', String(item === current));
        choice.onclick = () => select(item);
        group.append(choice);
      }
      content.append(group);
    }
    filters([0,1,2] as const,level,l => [t.easy,t.medium,t.hard][l]!,l => show(game,l,assisted));
    filters([false,true],assisted,a => a ? t.aidedWin : t.clearWin,a => show(game,level,a));
    const board = records.standings(variant,level,assisted);
    const summary = document.createElement('div');
    summary.className = 'row record-summary';
    const top = document.createElement('b');
    top.textContent = 'TOP ' + records.capacity;
    summary.append(t.completed.replace('{n}',String(board.count)),top);
    content.append(summary);
    if (!board.best.length) {
      paragraph(t.noWins);
      return;
    }
    const wrap = document.createElement('div');
    wrap.className = 'record-list';
    const table = document.createElement('table');
    const heading = table.createTHead().insertRow();
    for (const text of [t.rank,t.time,t.seed,t.finishedOn]) {
      const th = document.createElement('th');
      th.textContent = text;
      heading.append(th);
    }
    const body = table.createTBody();
    const dates = new Intl.DateTimeFormat(document.documentElement.lang, {year:'numeric',month:'2-digit',day:'2-digit'});
    board.best.forEach((entry,index) => {
      const row = body.insertRow();
      row.insertCell().textContent = String(index+1);
      row.insertCell().textContent = formatDuration(entry.elapsed,true);
      row.insertCell().textContent = entry.seed;
      const date = row.insertCell();
      date.textContent = dates.format(entry.finishedAt);
      date.title = new Date(entry.finishedAt).toLocaleString(document.documentElement.lang);
    });
    wrap.append(table);
    content.append(wrap);
  }

  function finish(game: Session) {
    const entry = records.finish(game);
    if (entry) persist();
    return entry;
  }

  return { show, finish, autoAssist: () => records.autoAssist };
}
