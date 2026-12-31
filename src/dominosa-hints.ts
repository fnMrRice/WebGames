namespace GridHints {
  export function dominosa(game: Dominosa.Game) {
    const {width:w, height:h, grid} = game.puzzle;
    const pairs = grid.flatMap((_,a) => GridHints.neighbors(w,h,a).filter(b => b > a).map(b => ({a,b})));
    const key = (a: number,b: number) => [grid[a],grid[b]].sort().join('·');
    const m = new CountHints.Model(pairs.map(({a,b}) => CountHints.cell(w,a) + '–' + CountHints.cell(w,b) + ' (' + key(a,b) + ')'),
      pairs.map(({a,b}) => game.partner[a] === b ? 1 : game.barriers.has(Dominosa.edgeKey(a,b)) ? 2 : 0));
    const all = CountHints.ids(pairs.length);
    const types = pairs.map(({a,b}) => key(a,b));
    for (const type of new Set(types)) m.add(type + hintText(' 骨牌', ' 骨牌', ' domino', ' ドミノ'), all.filter(j => types[j] === type), 1);
    grid.forEach((_,i) => m.add(CountHints.cell(w,i) + hintText(' 所属骨牌', ' 所屬骨牌', ' covering domino', ' を覆うドミノ'),
      all.filter(j => pairs[j]!.a === i || pairs[j]!.b === i), 1));
    const step = m.choose((i,on) => on || m.marks[i] === 1, {
      source:game.puzzle,
      rules:hintText('每种点数组合恰用一次，每格恰好配对一次。','每種點數組合恰用一次，每格恰好配對一次。',
        'Use each domino type and cover each cell exactly once.','各種類のドミノを1回ずつ使い、全マスを覆います。'),
      check:a => Dominosa.countSolutions(game.puzzle.maxNum,w,h,grid,1,22000,{pair:pairs[a.index]!,on:a.on}),
    });
    return step && {...step, ...pairs[step.index]!};
  }
}
