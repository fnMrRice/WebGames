namespace PathHints {
  export function tracks(game: Tracks.Game, placementsOnly = false) {
    const {width:w,height:h,start,end,rowClues,colClues,lockedEdges} = game.puzzle;
    const pair = (e: number) => Tracks.edgeEndpoints(w,h,e);
    const groups = PathHints.incident(w*h,game.edges.length,pair);
    const empty = (i: number) => game.edges.length + i;
    const gaps = hintText(' 空格', ' 空格', ' empty cells', ' 空きマス');
    const m = new CountHints.Model([...PathHints.endpoints(w,game.edges.length,pair), ...CountHints.cells(w,h).map(c => c + gaps)],
      [...game.edges, ...groups.map(() => 0)], placementsOnly);
    rowClues.forEach((n,r) => m.add('R' + (r+1) + ' (' + w + '−' + n + ')' + gaps, CountHints.ids(w).map(c => empty(r*w+c)), w-n));
    colClues.forEach((n,c) => m.add('C' + (c+1) + ' (' + h + '−' + n + ')' + gaps, CountHints.ids(h).map(r => empty(r*w+c)), h-n));
    groups.forEach((edges,i) => {
      const r = rowClues[Math.floor(i/w)], c = colClues[i%w];
      const count = i === start || i === end ? 1 : !r || !c ? 0 : r === w || c === h ? 2 : [0,2];
      m.add(CountHints.cell(w,i) + ' (R=' + r + ', C=' + c + ')' + hintText(' 进出轨道', ' 進出軌道', ' incident tracks', ' 出入りする線路'), edges, count);
      // Empty excludes every incident edge. Otherwise at least one edge is required.
      for (const e of edges) {
        const at = CountHints.cell(w,i), edge = m.names[e]!;
        m.add(m.names[empty(i)] + ' / ' + edge + ' ', [empty(i),e], [0,1], free =>
          free[0] === empty(i)
            ? hintText(`${edge} 经过 ${at}，所以 ${at} 不能留空。`, `${edge} 經過 ${at}，所以 ${at} 不能留空。`,
              `${edge} passes through ${at}, so ${at} cannot be empty.`, `${edge} は ${at} を通るため、${at} は空きマスにできません。`)
            : hintText(`${at} 必须留空，所以不能铺设 ${edge}。`, `${at} 必須留空，所以不能鋪設 ${edge}。`,
              `${at} must be empty, ruling out ${edge}.`, `${at} は空きマスなので、${edge} は引けません。`));
      }
      m.add(CountHints.cell(w,i) + hintText(' 空格标记或进出轨道', ' 空格標記或進出軌道', ' empty marker or incident tracks', ' 空き印または線路'), [empty(i),...edges], [1,2]);
    });
    lockedEdges.forEach((locked,i) => { if (locked) m.add(m.names[i] + hintText(' 固定轨道', ' 固定軌道', ' fixed track', ' 固定線路'), [i], 1); });
    return m.choose(i => i < game.edges.length && !lockedEdges[i], {
      source:game.puzzle,
      rules:CountHints.cell(w,start) + ' → ' + CountHints.cell(w,end) + '  R [' + rowClues.join(',') + '] C [' + colClues.join(',') + ']\n' +
        hintText('检查所有不重复经过格子的路径，沿途要满足固定轨道和行列数。','檢查所有不重複經過格子的路徑，沿途要滿足固定軌道和行列數。',
          'Check simple paths against all fixed tracks and row and column counts.','同じマスを通らず固定線路と行列の数を満たす経路を調べます。'),
      check:a => {
        const locks = lockedEdges.slice();
        if (a.on) locks[a.index] = true;
        return Tracks.countSolutions(w,h,start,end,rowClues,colClues,locks,1,22000,a.on ? -1 : a.index);
      },
    });
  }
}
