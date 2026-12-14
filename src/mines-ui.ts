function minesGame(): Game {
  const key = 'mines.v1';
  const root = get('#mines');
  const board = get('#mineBoard');
  const viewport = get('#mineWindow');
  const tiles: HTMLButtonElement[] = [];
  const timer = get('#mines time');
  const progress = get<HTMLProgressElement>('#mines progress');
  const text = () => mineText[document.documentElement.lang as Locale];
  const saved = read(key);
  const restored = isObject(saved) && Mines.Game.restore(saved.game);
  let game = restored || new Mines.Game('normal');
  let elapsed = restored && typeof saved.elapsed === 'number' && Number.isFinite(saved.elapsed)
    ? Math.max(0, saved.elapsed) : 0;
  let last = performance.now();
  let marking = false;
  let focus = restored && typeof saved.focus === 'number' && game.board.cells.includes(saved.focus)
    ? saved.focus : game.open.values().next().value ?? 0;
  const resumable = () => !game.over && !!(game.open.size || game.flags.size);
  function persist() {
    save(key, game.over ? { game: game.fresh(), elapsed: 0 } : { game, elapsed, focus });
  }
  function showTime() {
    const seconds = Math.floor(elapsed / 1000);
    timer.textContent = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  }
  function tick() {
    const now = performance.now();
    if (game.open.size && !game.over && !root.hidden && !document.hidden && !dialog.open) {
      elapsed += now - last;
      showTime();
    }
    last = now;
  }
  window.setInterval(tick, 500);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    if (!root.hidden) persist();
  });
  window.addEventListener('pagehide', () => { if (!root.hidden) persist(); });

  function move(i: number, flag: boolean) {
    if (game.over || dialog.open) return;
    tick();
    focus = i;
    const before = game.open.size, flags = game.flags.size;
    if (flag) game.flag(i);
    else game.reveal(i);
    if (game.hit >= 0) tone(135);
    else if (game.won) { tone(660); tone(880, .13); }
    else if (game.open.size !== before) tone(520);
    else if (game.flags.size !== flags) tone(360);
    render();
    persist();
  }

  function createTile(i: number) {
    const tile = document.createElement('button');
    tile.onclick = () => move(i, marking);
    tile.oncontextmenu = event => { event.preventDefault(); move(i, true); };
    tile.onkeydown = event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      const key = event.key.toLowerCase();
      if (key === 'f') move(i, true);
      else {
        const delta = { arrowleft: -1, arrowright: 1, arrowup: -game.board.side, arrowdown: game.board.side };
        if (!Object.hasOwn(delta, key)) return;
        const next = (i + delta[key as keyof typeof delta] + game.board.cells.length) % game.board.cells.length;
        tiles[focus]!.tabIndex = -1;
        focus = next;
        tiles[next]!.tabIndex = 0;
        tiles[next]!.focus();
      }
      event.preventDefault();
    };
    return tile;
  }

  function reset(mode: Mines.Mode, side = game.board.side, level = game.board.level) {
    closeModal();
    game = new Mines.Game(mode, side, level);
    elapsed = focus = 0;
    marking = false;
    board.classList.remove('zoomed');
    viewport.scrollTo(0, 0);
    persist();
    render();
  }
  function start(mode: Mines.Mode) {
    if (!resumable()) return reset(mode);
    modal(t.newGame + ' · ' + text()[mode]);
    paragraph(t.confirm);
    action(t.start, () => reset(mode));
    action(t.cancel, closeModal, false);
  }

  function describe(side: Mines.Size, level: Mines.Difficulty) {
    const mines = Mines.mineCount(side, level);
    const density = (100 * mines / (side * side)).toFixed(1);
    return [side + '×' + side, text().mines.replace('{n}', String(mines)), text().density + ' ' + density + '%'].join(' · ');
  }

  function configure() {
    const m = text();
    let { side, level } = game.board;
    modal(m.setup);
    function options(title: string, values: string[], select: (index: number) => void) {
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = title;
      group.className = 'mine-options';
      group.append(legend);
      content.append(group);
      return values.map((value, i) => {
        const el = document.createElement('button');
        el.textContent = value;
        el.append(document.createElement('small'));
        el.onclick = () => { select(i); update(); };
        group.append(el);
        return el;
      });
    }
    const sizes = options(m.size, m.sizes, i => { side = Mines.sizes[i]!; });
    const levels = options(t.difficulty, Mines.levels.map(l => t[l]), i => { level = Mines.levels[i]!; });
    const summary = document.createElement('p');
    summary.className = 'mine-summary';
    summary.setAttribute('aria-live', 'polite');
    content.append(summary);
    function update() {
      sizes.forEach((el, i) => {
        const n = Mines.sizes[i]!;
        el.setAttribute('aria-pressed', String(n === side));
        el.querySelector('small')!.textContent = n + '×' + n;
      });
      levels.forEach((el, i) => {
        const l = Mines.levels[i]!;
        el.setAttribute('aria-pressed', String(l === level));
        el.querySelector('small')!.textContent = m.mines.replace('{n}', String(Mines.mineCount(side, l)));
      });
      summary.textContent = describe(side, level);
    }
    update();
    if (resumable()) paragraph(t.confirm);
    action(t.start + ' · ' + m[game.mode], () => reset(game.mode, side, level));
  }
  button('mineSetup').onclick = button('mineNew').onclick = configure;
  button('mineRating').onclick = () => {
    const m = text();
    modal(m.rating);
    paragraph(describe(game.board.side, game.board.level));
    paragraph('3BV  ' + (game.benchmark || '—'));
    paragraph(m.benchmark);
    paragraph(m.scale);
  };
  button('mineZoom').onclick = () => {
    const zoomed = board.classList.toggle('zoomed');
    if (zoomed) {
      const { side } = game.board;
      const pitch = board.offsetWidth / side;
      const i = game.open.size || game.flags.size ? focus : Math.floor(side / 2) * (side + 1);
      viewport.scrollTo((i % side + .5) * pitch - viewport.clientWidth / 2,
        (Math.floor(i / side) + .5) * pitch - viewport.clientHeight / 2);
    }
    renderZoom();
  };
  function renderZoom() {
    const zoomed = board.classList.contains('zoomed');
    label('mineZoom', zoomed ? text().fit : text().zoom);
    button('mineZoom').setAttribute('aria-pressed', String(zoomed));
  }
  button('mineNormal').onclick = () => { if (game.mode !== 'normal') start('normal'); };
  button('mineExpert').onclick = () => { if (game.mode !== 'expert') start('expert'); };
  button('mineDig').onclick = () => { marking = false; render(); };
  button('mineFlag').onclick = () => { marking = true; render(); };
  button('minePause').onclick = () => {
    tick();
    modal(t.paused, true);
    paragraph(t.time + '  ' + timer.textContent);
    action(t.resume, closeModal);
  };

  function drawTile(tile: HTMLElement, n: number | undefined, icon?: string) {
    tile.className = 'mine-tile' + (n === undefined ? ' covered' : '');
    if (n) tile.dataset.n = String(n);
    else delete tile.dataset.n;
    if (icon) tile.innerHTML = '<svg aria-hidden="true"><use href="#' + icon + '"/></svg>';
    else tile.textContent = n ? String(n) : '';
  }

  function render() {
    const m = text();
    const { side, level, cells } = game.board;
    if (tiles.length !== cells.length) {
      tiles.length = 0;
      tiles.push(...cells.map(createTile));
      board.style.setProperty('--side', String(side));
      board.replaceChildren(...tiles);
    }
    get('#mineSetup span').textContent = side + '×' + side + ' · ' + t[level];
    button('mineSetup').title = m.setup;
    get('#mineRating b').textContent = String(game.benchmark || '—');
    button('mineRating').title = m.rating;
    renderZoom();
    const lost = game.hit >= 0;
    const expert = game.mode === 'expert';
    const remaining = game.board.total - game.flags.size;
    showTime();
    label('mineBoard', m.title);
    label('minePause', t.pause);
    button('minePause').disabled = !game.open.size || game.over;
    button('mineNormal').textContent = m.normal;
    button('mineExpert').textContent = m.expert;
    button('mineNormal').setAttribute('aria-pressed', String(!expert));
    button('mineExpert').setAttribute('aria-pressed', String(expert));
    get('.mine-count b').textContent = String(remaining);
    get('.mine-count span').textContent = m.flags;
    get('.mine-count').title = m.flags;
    get('.mine-message').classList.toggle('lost', lost);
    get('.mine-message h2').textContent = game.won ? m.win : game.guessed ? m.guess : lost ? m.loss :
      game.open.size ? m.playing : m.ready;
    get('.mine-message p').textContent = game.won ? m.result : game.guessed ? m.changed : lost ? m.exploded :
      expert ? m.expertRule : m.normalRule;
    progress.max = game.board.cells.length - game.board.total;
    progress.value = game.open.size;
    progress.setAttribute('aria-label', m.progress);
    get('.mine-progress span').textContent = m.progress;
    get('.mine-progress b').textContent = progress.value + ' / ' + progress.max;
    get('#mineDig span').textContent = m.dig;
    get('#mineFlag span').textContent = m.flag;
    button('mineDig').setAttribute('aria-pressed', String(!marking));
    button('mineFlag').setAttribute('aria-pressed', String(marking));
    button('mineDig').disabled = button('mineFlag').disabled = game.over;
    get('#mineNew span').textContent = t.newGame;
    tiles.forEach((tile, i) => {
      const n = game.open.has(i) ? game.clue(i) : undefined;
      const flag = game.flags.has(i);
      const mine = lost && game.layout.has(i);
      const wrong = lost && flag && !mine;
      drawTile(tile, n, wrong ? 'cross' : flag ? 'pennant' : mine ? 'mineIcon' : undefined);
      if (wrong || mine) tile.classList.remove('covered');
      if (wrong) tile.classList.add('missed');
      if (i === game.hit) tile.classList.add('hit');
      tile.disabled = game.over;
      tile.tabIndex = i === focus ? 0 : -1;
      const at = t.at.replace('{r}', String(Math.floor(i / side) + 1)).replace('{c}', String(i % side + 1));
      const state = wrong ? m.wrong : flag ? m.marked : mine ? m.mine : n ?? m.closed;
      tile.setAttribute('aria-label', at + ' · ' + state);
    });
  }

  function preview() {
    const sample = document.createElement('div');
    sample.className = 'preview mine-preview';
    sample.setAttribute('aria-hidden', 'true');
    for (const value of ['..1F..', '.1112.', '.2001F', 'F21011', '..2110', '...F10'].join('')) {
      const tile = document.createElement('span');
      drawTile(tile, /\d/.test(value) ? Number(value) : undefined, value === 'F' ? 'pennant' : undefined);
      sample.append(tile);
    }
    return sample;
  }
  return {
    id: 'mines', title: () => text().title, category: () => t.category, description: () => text().intro,
    preview, resumable,
    render: () => { last = performance.now(); render(); },
    leave: () => { tick(); persist(); if (game.over) start(game.mode); },
    help: () => {
      modal(t.help);
      const m = text();
      [m.rules, m.controls, m.modes].forEach(paragraph);
    }
  };
}
