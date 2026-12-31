namespace PathHints {
  export function loopy(game: Loopy.Game, placementsOnly = false) {
    const {width:w,height:h,clues} = game.puzzle;
    const pair = (e: number) => Loopy.edgeEndpoints(w,h,e);
    const m = new CountHints.Model(PathHints.endpoints(w+1,game.edges.length,pair), game.edges, placementsOnly);
    clues.forEach((n,i) => {
      if (n >= 0) m.add(CountHints.cell(w,i) + hintText(' 四边', ' 四邊', ' surrounding', ' 周囲の') + PathHints.line(), Loopy.cellEdges(w,h,Math.floor(i/w),i%w), n);
    });
    PathHints.incident((w+1)*(h+1),game.edges.length,pair).forEach((edges,i) => {
      m.add(hintText('顶点 ', '頂點 ', 'Vertex ', '頂点 ') + CountHints.cell(w+1,i) + PathHints.line(), edges, [0,2]);
    });
    return m.choose(() => true, {
      source:game.puzzle,
      rules:hintText('满足数字和顶点度数后，所有线段还必须连成唯一一个闭环。','滿足數字和頂點度數後，所有線段還必須連成唯一一個閉環。',
        'Match clue counts and vertex degrees, then check that all lines belong to one closed loop.',
        '各数字と頂点の線数を満たし、全ての線が1つのループになるか調べます。'),
      check:a => Loopy.countSolutions(w,h,clues,1,22000,a),
    });
  }
}
