namespace GridHints {
  export function stars(game: Stars.Game, placementsOnly = false) {
    const {size:n, regions} = game.puzzle;
    const m = new CountHints.Model(CountHints.cells(n,n), game.marks, placementsOnly);
    GridHints.lines(n,n,(label,line) => m.add(label + ' ★ ', line, 1));
    for (const region of new Set(regions)) {
      const group = CountHints.ids(n*n).filter(i => regions[i] === region);
      m.add(m.names[group[0]!] + hintText(' 所在区域 ★ ', ' 所在區域 ★ ', ' region ★ ', ' の領域 ★ '), group, 1);
    }
    GridHints.noTouch(m,n,n,true,hintText('相邻星星', '相鄰星星', 'Touching stars', '隣接する星'));
    return m.choose(() => true, {
      source:game.puzzle,
      rules:hintText('逐行放置一颗星，排除同列、同区或相邻的位置。', '逐行放置一顆星，排除同列、同區或相鄰的位置。',
        'Place one star per row, excluding occupied columns, occupied regions and touching positions.',
        '各行に星を1つ置き、同じ列・領域と隣接する位置を除きます。'),
      check:a => Stars.countSolutions(n,regions,1,20000,a),
    });
  }
}
