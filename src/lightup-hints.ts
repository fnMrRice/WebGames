namespace GridHints {
  export function lightup(game: LightUp.Game, placementsOnly = false) {
    const {width:w, height:h, cells:board} = game.puzzle;
    const m = new CountHints.Model(CountHints.cells(w,h), game.marks, placementsOnly);
    const white = (i: number) => board[i] === -2;
    board.forEach((v, i) => {
      if (v >= 0) m.add(m.names[i] + hintText(' 邻接灯泡', ' 相鄰燈泡', ' adjacent bulbs', ' の隣の電球'), GridHints.neighbors(w,h,i).filter(white), v);
    });
    board.forEach((v, i) => {
      if (v !== -2) return;
      const visible = [i];
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const ray = [i];
        for (let r = Math.floor(i/w)+dr, c = i%w+dc; r >= 0 && r < h && c >= 0 && c < w; r += dr, c += dc) {
          if (!white(r*w+c)) break;
          visible.push(r*w+c);
          ray.push(r*w+c);
        }
        if (ray.length > 1 && dr+dc > 0) m.add(hintText('直线上互见的灯泡 ', '直線上互見的燈泡 ', 'Mutually visible bulbs ', '見通せる電球 ') +
          m.names[i] + '–' + m.names[ray[ray.length-1]!] + ' ', ray, [0,1]);
      }
      m.add(hintText('能照亮 ', '能照亮 ', 'Bulbs lighting ', '照らす電球 ') + m.names[i] + ' ', visible, GridHints.atLeastOne(visible));
    });
    return m.choose(white, {
      source:game.puzzle,
      rules:hintText('每个白格必须被照亮，灯泡不能互相照射，数字墙的相邻灯数必须恰好达标。',
        '每個白格必須被照亮，燈泡不能互相照射，數字牆的相鄰燈數必須恰好達標。',
        'All white squares need light, bulbs cannot see each other and numbered walls must have exactly the indicated number of bulbs.',
        '全ての白マスを照らし、電球同士が向き合わず、壁の数字に一致する配置を調べます。'),
      check:a => LightUp.countSolutions(w,h,board,1,25000,a),
    });
  }
}
