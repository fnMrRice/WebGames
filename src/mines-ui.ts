function minesGame(): Game {
  const key = 'mines.v1';
  const root = get('#mines');
  const board = get('#mineBoard');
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
  let focus = 0;
  const resumable = () => !game.over && !!(game.open.size || game.flags.size);
  function persist() {
    save(key, game.over ? { game: game.fresh(), elapsed: 0 } : { game, elapsed });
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

  const tiles = game.board.cells.map(i => {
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
    board.append(tile);
    return tile;
  });

  function start(mode: Mines.Mode) {
    function reset() {
      closeModal();
      game = new Mines.Game(mode, game.board.side, game.board.level);
      elapsed = focus = 0;
      marking = false;
      persist();
      render();
    }
    if (!resumable()) return reset();
    modal(t.newGame + ' · ' + text()[mode]);
    paragraph(t.confirm);
    action(t.start, reset);
    action(t.cancel, closeModal, false);
  }
  button('mineNormal').onclick = () => { if (game.mode !== 'normal') start('normal'); };
  button('mineExpert').onclick = () => { if (game.mode !== 'expert') start('expert'); };
  button('mineNew').onclick = () => start(game.mode);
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
      const at = t.at.replace('{r}', String(Math.floor(i / game.board.side) + 1)).replace('{c}', String(i % game.board.side + 1));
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
