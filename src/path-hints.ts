namespace PathHints {
  const {cell, ids, Model} = CountHints;
  const t = hintText;
  const line = () => t(' 连线', ' 連線', ' lines', ' 線');
  function endpoints(w: number, count: number, pair: (e: number) => [number,number]) {
    return ids(count).map(e => pair(e).map(i => cell(w,i)).join('–'));
  }
  function incident(n: number, size: number, pair: (e: number) => [number,number]) {
    const groups = ids(n).map(() => [] as number[]);
    for (let e = 0; e < size; e++) for (const v of pair(e)) groups[v]!.push(e);
    return groups;
  }

  export function loopy(game: Loopy.Game, placementsOnly = false) {
    const {width:w,height:h,clues} = game.puzzle;
    const pair = (e: number) => Loopy.edgeEndpoints(w,h,e);
    const m = new Model(endpoints(w+1,game.edges.length,pair), game.edges, placementsOnly);
    clues.forEach((n,i) => {
      if (n >= 0) m.add(cell(w,i) + t(' 四边', ' 四邊', ' surrounding', ' 周囲の') + line(), Loopy.cellEdges(w,h,Math.floor(i/w),i%w), n);
    });
    incident((w+1)*(h+1),game.edges.length,pair).forEach((edges,i) => {
      m.add(t('顶点 ', '頂點 ', 'Vertex ', '頂点 ') + cell(w+1,i) + line(), edges, [0,2]);
    });
    return m.choose(() => true, {
      source:game.puzzle,
      rules:t('满足数字和顶点度数后，所有线段还必须连成唯一一个闭环。','滿足數字和頂點度數後，所有線段還必須連成唯一一個閉環。',
        'Match clue counts and vertex degrees, then check that all lines belong to one closed loop.',
        '各数字と頂点の線数を満たし、全ての線が1つのループになるか調べます。'),
      check:a => Loopy.countSolutions(w,h,clues,1,22000,a),
    });
  }

  export function palisade(p: Palisade.PalisadePuzzle, marks: readonly number[], placementsOnly = false) {
    const {width:w,height:h,clues} = p;
    const m = new Model(endpoints(w,marks.length,e => Palisade.edgeCells(w,h,e)), marks, placementsOnly);
    clues.forEach((n,i) => {
      if (n < 0) return;
      const {borderWalls,edges} = Palisade.cellEdges(w,h,i);
      m.add(cell(w,i) + ' ' + n + ' − ' + borderWalls + t(' 条外墙，内墙', ' 條外牆，內牆', ' border walls, inner walls', ' 外壁、内壁'), edges, n-borderWalls);
    });
    return m.choose(() => true, {
      source:p,
      rules:t('每个区域要连通，内部不能有墙，所有数字都要满足。区域面积为 ',
        '每個區域要連通，內部不能有牆，所有數字都要滿足。區域面積為 ',
        'Check wall counts, connectivity and no internal walls. Each region has area ',
        '壁の数、連結、内部の壁なしを満たし、各領域の面積は ') + p.regionSize,
      check:a => Palisade.countSolutions(w,h,p.regionSize,clues,1,5000,{edge:a.index,wall:a.on}),
    });
  }

  export function pearl(game: Pearl.Game, placementsOnly = false) {
    const {width:w,height:h,pearls} = game.puzzle;
    const pair = (e: number) => Pearl.edgeEndpoints(w,h,e);
    const m = new Model(endpoints(w,game.edges.length,pair), game.edges, placementsOnly);
    const groups = incident(w*h,game.edges.length,pair);
    groups.forEach((edges,i) => {
      const color = pearls[i];
      const label = cell(w,i);
      m.add(label + line(), edges, color ? 2 : [0,2]);
      if (!color) return;
      for (const horizontal of [true,false]) {
        const axis = edges.filter(e => (e < Pearl.hEdgeCount(w,h)) === horizontal);
        const dir = horizontal ? ' ↔ ' : ' ↕ ';
        if (color === 1) {
          m.add(label + t(' 白珠直行', ' 白珠直行', ' white goes straight', ' 白は直進') + dir, axis, [0,2]);
        } else {
          m.add(label + t(' 黑珠转弯', ' 黑珠轉彎', ' black turns', ' 黒は曲がる') + dir, axis, 1);
          for (const e of axis) {
            const j = pair(e).find(k => k !== i)!;
            if (pearls[j] === 2 || !groups[j]!.some(f => f !== e && (f < Pearl.hEdgeCount(w,h)) === horizontal)) {
              m.add(label + ' → ' + cell(w,j) + t(' 黑珠后不能再直行一格，连线', ' 黑珠後不能再直行一格，連線',
                ' cannot continue straight after black, lines', ' 黒の隣で直進不可、線'), [e], 0);
            }
          }
        }
      }
    });
    return m.choose(() => true, {
      source:game.puzzle,
      rules:t('单环过黑珠时转弯且两侧直行，过白珠时直行且至少一侧转弯。',
        '單環過黑珠時轉彎且兩側直行，過白珠時直行且至少一側轉彎。',
        'One loop must turn at black and go straight on both sides, and go straight at white with a turn next to it.',
        '単一ループで黒は曲がり両隣は直進。白は直進し隣の少なくとも一方で曲がります。'),
      check:a => Pearl.countSolutions(w,h,pearls,1,5000,a),
    });
  }

  export function tracks(game: Tracks.Game, placementsOnly = false) {
    const {width:w,height:h,start,end,rowClues,colClues,lockedEdges} = game.puzzle;
    const pair = (e: number) => Tracks.edgeEndpoints(w,h,e);
    const groups = incident(w*h,game.edges.length,pair);
    const empty = (i: number) => game.edges.length + i;
    const gaps = t(' 空格', ' 空格', ' empty cells', ' 空きマス');
    const m = new Model([...endpoints(w,game.edges.length,pair), ...CountHints.cells(w,h).map(c => c + gaps)],
      [...game.edges, ...groups.map(() => 0)], placementsOnly);
    rowClues.forEach((n,r) => m.add('R' + (r+1) + ' (' + w + '−' + n + ')' + gaps, ids(w).map(c => empty(r*w+c)), w-n));
    colClues.forEach((n,c) => m.add('C' + (c+1) + ' (' + h + '−' + n + ')' + gaps, ids(h).map(r => empty(r*w+c)), h-n));
    groups.forEach((edges,i) => {
      const r = rowClues[Math.floor(i/w)], c = colClues[i%w];
      const count = i === start || i === end ? 1 : !r || !c ? 0 : r === w || c === h ? 2 : [0,2];
      m.add(cell(w,i) + ' (R=' + r + ', C=' + c + ')' + t(' 进出轨道', ' 進出軌道', ' incident tracks', ' 出入りする線路'), edges, count);
      // Empty excludes every incident edge. Otherwise at least one edge is required.
      for (const e of edges) {
        const at = cell(w,i), edge = m.names[e]!;
        m.add(m.names[empty(i)] + ' / ' + edge + ' ', [empty(i),e], [0,1], free =>
          free[0] === empty(i)
            ? t(`${edge} 经过 ${at}，所以 ${at} 不能留空。`, `${edge} 經過 ${at}，所以 ${at} 不能留空。`,
              `${edge} passes through ${at}, so ${at} cannot be empty.`, `${edge} は ${at} を通るため、${at} は空きマスにできません。`)
            : t(`${at} 必须留空，所以不能铺设 ${edge}。`, `${at} 必須留空，所以不能鋪設 ${edge}。`,
              `${at} must be empty, ruling out ${edge}.`, `${at} は空きマスなので、${edge} は引けません。`));
      }
      m.add(cell(w,i) + t(' 空格标记或进出轨道', ' 空格標記或進出軌道', ' empty marker or incident tracks', ' 空き印または線路'), [empty(i),...edges], [1,2]);
    });
    lockedEdges.forEach((locked,i) => { if (locked) m.add(m.names[i] + t(' 固定轨道', ' 固定軌道', ' fixed track', ' 固定線路'), [i], 1); });
    return m.choose(i => i < game.edges.length && !lockedEdges[i], {
      source:game.puzzle,
      rules:cell(w,start) + ' → ' + cell(w,end) + '  R [' + rowClues.join(',') + '] C [' + colClues.join(',') + ']\n' +
        t('检查所有不重复经过格子的路径，沿途要满足固定轨道和行列数。','檢查所有不重複經過格子的路徑，沿途要滿足固定軌道和行列數。',
          'Check simple paths against all fixed tracks and row and column counts.','同じマスを通らず固定線路と行列の数を満たす経路を調べます。'),
      check:a => {
        const locks = lockedEdges.slice();
        if (a.on) locks[a.index] = true;
        return Tracks.countSolutions(w,h,start,end,rowClues,colClues,locks,1,22000,a.on ? -1 : a.index);
      },
    });
  }

  // These games use different domains, but share the same hint entry points.
  export function signpost(game: Signpost.Game) { return Signpost.explain(game); }
  export function bridges(game: Bridges.Game) { return Bridges.explain(game); }
  export function galaxies(game: Galaxies.Game) { return Galaxies.explain(game); }
  export function net(game: Net.Game) { return Net.explain(game); }
}
