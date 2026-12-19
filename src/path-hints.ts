namespace PathHints {
  const {cell, ids, Model, example} = CountHints;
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

  export function loopy(game: Loopy.Game) {
    const {width:w,height:h,clues,solution} = game.puzzle;
    const pair = (e: number) => Loopy.edgeEndpoints(w,h,e);
    const m = new Model(endpoints(w+1,solution.length,pair), game.edges, solution);
    clues.forEach((n,i) => {
      if (n >= 0) m.add(cell(w,i) + t(' 四边', ' 四邊', ' surrounding', ' 周囲の') + line(), Loopy.cellEdges(w,h,Math.floor(i/w),i%w), n);
    });
    incident((w+1)*(h+1),solution.length,pair).forEach((edges,i) => {
      m.add(t('顶点 ', '頂點 ', 'Vertex ', '頂点 ') + cell(w+1,i) + line(), edges, [0,2]);
    });
    return m.choose(() => true);
  }

  export function palisade(p: Palisade.PalisadePuzzle, marks: readonly number[]) {
    const {width:w,height:h,clues,solutionWalls} = p;
    const m = new Model(endpoints(w,marks.length,e => Palisade.edgeCells(w,h,e)), marks, solutionWalls.map(Boolean));
    clues.forEach((n,i) => {
      if (n < 0) return;
      const {borderWalls,edges} = Palisade.cellEdges(w,h,i);
      m.add(cell(w,i) + ' ' + n + ' − ' + borderWalls + t(' 条外墙，内墙', ' 條外牆，內牆', ' border walls, inner walls', ' 外壁、内壁'), edges, n-borderWalls);
    });
    const step = m.choose(() => true);
    if (step?.kind !== 'example') return step;
    const trial = Palisade.countSolutions(w,h,p.regionSize,clues,1,5000,{edge:step.index, wall:!step.on});
    if (trial.count || trial.truncated) return step;
    const assumed = step.on ? t('连通', '連通', 'open', '開') : t('筑墙', '築牆', 'wall', '壁');
    const why = t('假设两格之间', '假設兩格之間', 'Assume ', '仮定 ') + assumed + ' (' + m.names[step.index] + ')\n' +
      t('逐一检查满足墙数的分区，能同时保证每区连通、没有内墙且面积为 ',
        '逐一檢查滿足牆數的分區，能同時保證每區連通、沒有內牆且面積為 ',
        'Check all partitions matching wall counts, connectivity, no internal walls and area ',
        '壁の数、連結、内部の壁なしを満たし、各領域の面積が ') + p.regionSize +
      t(' 的方案为 0，排除这个假设。', ' 的方案為 0，排除此假設。', '. No completion, so reject this assumption.', ' の解は0通り。仮定に矛盾します。');
    return {...step, kind:'contradiction' as const, reason:why};
  }

  export function pearl(game: Pearl.Game) {
    const {width:w,height:h,pearls,solution} = game.puzzle;
    const pair = (e: number) => Pearl.edgeEndpoints(w,h,e);
    const m = new Model(endpoints(w,solution.length,pair), game.edges, solution);
    const groups = incident(w*h,solution.length,pair);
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
      rules:t('单环过黑珠时转弯且两侧直行，过白珠时直行且至少一侧转弯。',
        '單環過黑珠時轉彎且兩側直行，過白珠時直行且至少一側轉彎。',
        'One loop must turn at black and go straight on both sides, and go straight at white with a turn next to it.',
        '単一ループで黒は曲がり両隣は直進。白は直進し隣の少なくとも一方で曲がります。'),
      check:a => Pearl.countSolutions(w,h,pearls,1,5000,a),
    });
  }

  export function tracks(game: Tracks.Game) {
    const {width:w,height:h,start,end,rowClues,colClues,solution,lockedEdges} = game.puzzle;
    const pair = (e: number) => Tracks.edgeEndpoints(w,h,e);
    const groups = incident(w*h,solution.length,pair);
    const empty = (i: number) => solution.length + i;
    const gaps = t(' 空格', ' 空格', ' empty cells', ' 空きマス');
    const m = new Model([...endpoints(w,solution.length,pair), ...CountHints.cells(w,h).map(c => c + gaps)],
      [...game.edges, ...groups.map(() => 0)], [...solution, ...groups.map(edges => edges.every(e => !solution[e]))]);
    rowClues.forEach((n,r) => m.add('R' + (r+1) + ' (' + w + '−' + n + ')' + gaps, ids(w).map(c => empty(r*w+c)), w-n));
    colClues.forEach((n,c) => m.add('C' + (c+1) + ' (' + h + '−' + n + ')' + gaps, ids(h).map(r => empty(r*w+c)), h-n));
    groups.forEach((edges,i) => {
      const r = rowClues[Math.floor(i/w)], c = colClues[i%w];
      const count = i === start || i === end ? 1 : !r || !c ? 0 : r === w || c === h ? 2 : [0,2];
      m.add(cell(w,i) + ' (R=' + r + ', C=' + c + ')' + t(' 进出轨道', ' 進出軌道', ' incident tracks', ' 出入りする線路'), edges, count);
      // Empty excludes every incident edge. Otherwise at least one edge is required.
      for (const e of edges) m.add(m.names[empty(i)] + ' / ' + m.names[e] + ' ', [empty(i),e], [0,1]);
      m.add(cell(w,i) + t(' 空格标记或进出轨道', ' 空格標記或進出軌道', ' empty marker or incident tracks', ' 空き印または線路'), [empty(i),...edges], [1,2]);
    });
    lockedEdges.forEach((locked,i) => { if (locked) m.add(m.names[i] + t(' 固定轨道', ' 固定軌道', ' fixed track', ' 固定線路'), [i], 1); });
    const step = m.choose(i => i < solution.length && !lockedEdges[i]);
    if (step?.kind !== 'example') return step;
    const locks = lockedEdges.slice();
    if (!step.on) locks[step.index] = true;
    const trial = Tracks.countSolutions(w,h,start,end,rowClues,colClues,locks,1,22000,step.on ? step.index : -1);
    if (trial.count || trial.truncated) return step;
    const why = t('假设', '假設', 'Suppose we ', '仮に') +
      (step.on ? t('排除', '排除', 'exclude ', '除外 ') : t('铺设', '鋪設', 'lay ', '設置 ')) + m.names[step.index] + '\n' +
      cell(w,start) + ' → ' + cell(w,end) + '  R [' + rowClues.join(',') + '] C [' + colClues.join(',') + ']\n' +
      t('检查所有不重复经过格子的路径，能同时满足固定轨道和行列数的有 0 条，假设不成立。',
        '檢查所有不重複經過格子的路徑，能同時滿足固定軌道和行列數的有 0 條，假設不成立。',
        'No simple path satisfies all fixed tracks and row and column counts under this assumption.',
        '同じマスを通らず固定線路と行列の数を満たす経路は0通り。仮定に矛盾します。');
    return {...step, kind:'contradiction' as const, reason:why};
  }

  export function signpost(game: Signpost.Game) {
    const {width:w,height:h,dirs,givens,solutionNext} = game.puzzle;
    const links = dirs.flatMap((dir,from) => Signpost.rayTargets(w,h,from,dir).map(to => ({from,to})));
    const names = links.map(({from,to}) => cell(w,from) + ' → ' + cell(w,to));
    const m = new Model(names, links.map(({from,to}) => game.next[from] === to ? 1 : 0), links.map(({from,to}) => solutionNext[from] === to));
    links.forEach(({from,to},i) => {
      const a = givens[from]!, b = givens[to]!;
      if (b === 1 || (a && b && b !== a+1) || (a && !b && givens.includes(a+1)) || (b && !a && givens.includes(b-1))) {
        m.add(names[i] + ' (' + (a || '?') + ' → ' + (b || '?') + ')' + t(' 与已知编号顺序冲突，连线', ' 與已知編號順序衝突，連線',
          ' conflicts with consecutive givens, links', ' 既知の番号と連続しない、線'), [i], 0);
      }
    });
    givens.forEach((v,i) => {
      const all = ids(links.length);
      if (v !== w*h) m.add(cell(w,i) + t(' 箭头方向的后继', ' 箭頭方向的後繼', ' successor along arrow', ' 矢印上の次のマス'), all.filter(j => links[j]!.from === i), 1);
      if (v !== 1) m.add(cell(w,i) + t(' 指向这里的前驱', ' 指向此處的前驅', ' incoming arrow', ' ここに向かう矢印'), all.filter(j => links[j]!.to === i), 1);
    });
    const step = m.choose((i,on) => on || m.marks[i] === 1);
    return step && {...step, ...links[step.index]!};
  }

  export function bridges(game: Bridges.Game) {
    const {width:w,islands,edges,crosses,solution} = game.puzzle;
    const name = (i: number) => cell(w,islands[i]!.r*w+islands[i]!.c);
    const channel = (i: number) => name(edges[i]!.a) + '–' + name(edges[i]!.b);
    const around = (i: number) => edges.filter(e => e.a === i || e.b === i).map(e => e.id);
    const free = (i: number) => islands[i]!.req - around(i).reduce((s,j) => s + game.bridges[j]!,0);
    const cap = (i: number) => crosses[i]!.some(j => game.bridges[j]) ? 0 :
      Math.min(2-game.bridges[i]!, free(edges[i]!.a), free(edges[i]!.b));
    const fallback = game.hint();
    if (!fallback) return null;
    if (game.bridges.every((v,i) => v <= solution[i]!)) {
      for (const {id,req} of islands) {
        const group = around(id);
        for (const i of group) {
          const max = group.filter(j => j !== i).reduce((s,j) => s + cap(j), 0);
          const need = free(id) - max;
          if (need <= 0 || need > cap(i)) continue;
          const target = game.bridges[i]! + need;
          return {edgeId:i,target, minimum:need, reason:name(id) + ' (' + req + ')' +
            t(' 还缺 ', ' 還缺 ', ' still needs ', ' の不足 ') + free(id) +
            t('，其他通道最多再建 ', '，其他通道最多再建 ', ', other channels can add at most ', '、他の経路に追加可能な上限 ') +
            max + '\n' + channel(i) + t(' 至少补 ', ' 至少補 ', ' must add at least ', ' に最低限追加 ') + need};
        }
      }
    }
    const island = islands[edges[fallback.edgeId]!.a]!;
    const sum = around(island.id).map(i => solution[i]).join(' + ');
    return {...fallback, minimum:0, reason:example() + '\n' + name(island.id) + '  ' + sum + ' = ' + island.req + '\n' + channel(fallback.edgeId) + ' → ' + fallback.target};
  }

  export function galaxies(game: Galaxies.Game) {
    const {width:w,height:h,dots,solutionOwner,solutionEdges} = game.puzzle;
    const seeds = new Map<number,number>();
    for (const d of dots) for (const i of Galaxies.dotSeedCells(w,h,d.dx,d.dy)) seeds.set(i,d.id);
    const choices = ids(w*h).map(i => dots.filter(d => {
      const r = d.dy - Math.floor(i/w) - 1, c = d.dx - i%w - 1;
      if (r < 0 || r >= h || c < 0 || c >= w) return false;
      return [i,r*w+c].every(j => !seeds.has(j) || seeds.get(j) === d.id);
    }).map(d => d.id));
    const dot = (i: number) => {
      const d = dots.find(d => d.id === i)!;
      return 'R' + ((d.dy+1)/2) + 'C' + ((d.dx+1)/2);
    };
    const pairs: [number,number][] = [];
    for (let i = 0; i < w*h; i++) {
      const r = Math.floor(i/w), c = i%w;
      if (c < w-1) pairs[Galaxies.vWallId(w,r,c)] = [i,i+1];
      if (r < h-1) pairs[Galaxies.hWallId(w,h,r,c)] = [i,i+w];
    }
    const first = game.hint();
    if (!first) return null;
    for (const [e,[a,b]] of pairs.entries()) {
      if (game.edges[e] === solutionEdges[e]) continue;
      const separate = choices[a]!.every(id => !choices[b]!.includes(id));
      const together = choices[a]!.length === 1 && choices[b]!.length === 1 && !separate;
      if (!(solutionEdges[e] ? separate : together)) continue;
      const show = (i: number) => cell(w,i) + ' → ' + choices[i]!.map(dot).join(', ');
      return {index:e,on:separate, reason:t('旋转 180° 后不能出界或占用别的中心。两格可选中心为',
        '旋轉 180° 後不能出界或占用別的中心。兩格可選中心為', 'A half-turn must stay inside and avoid other centers. Possible centers',
        '180°回転後に盤外や別の中心に重ならない中心候補') + '\n' + show(a) + '\n' + show(b) + '\n' +
        (separate ? t('没有共同中心，必须分开。','沒有共同中心，必須分開。','No common center, so separate them.','共通の中心がないので区切ります。')
          : t('只能属于同一中心。','只能屬於同一中心。','Both must use the same center.','同じ中心に属します。'))};
    }
    return {index:first.edge,on:solutionEdges[first.edge]!,reason:example() + '\n' +
      t('两格的对称中心', '兩格的對稱中心', 'Symmetry centers', '対称の中心') + '\n' +
      pairs[first.edge]!.map(i => cell(w,i) + ' → ' + dot(solutionOwner[i]!)).join('\n')};
  }

  export function net(game: Net.Game) {
    const {size:n,solutionMasks} = game.puzzle;
    const dirs = ['↑','→','↓','←'];
    const show = (mask: number) => dirs.filter((_,j) => mask & (1 << j)).join('');
    const domains = game.masks.map(mask => [...new Set(ids(4).map(k => Net.rotateCW(mask,k)))]);
    const rotate = (i: number, target: number, why: string) => {
      const turns = [1,2,3].find(k => Net.rotateCW(game.masks[i]!,k) === target)!;
      return {index:i, turns, reason:why + '\n' + cell(n,i) + '  ' + show(game.masks[i]!) + ' ↻ ×' + turns + ' = ' + show(target)};
    };
    for (let changed = true; changed;) {
      changed = false;
      for (const [i,domain] of domains.entries()) {
        const adj = [i >= n ? i-n : -1, i%n < n-1 ? i+1 : -1, i+n < n*n ? i+n : -1, i%n ? i-1 : -1];
        const kept = domain.filter(mask => adj.every((j,k) => {
          const open = !!(mask & (1 << k));
          return j < 0 ? !open : domains[j]!.some(other => !!(other & (1 << ((k+2)%4))) === open);
        }));
        if (!kept.length || kept.length === domain.length) continue;
        changed = true;
        domains[i] = kept;
        if (kept.length === 1 && game.masks[i] !== kept[0]) {
          const constraints = adj.flatMap((j,k) => {
            if (j < 0) return [dirs[k] + ' ×'];
            const facing = domains[j]!.map(mask => !!(mask & (1 << ((k+2)%4))));
            if (facing.every(Boolean)) return [dirs[k] + ' ✓'];
            if (!facing.some(Boolean)) return [dirs[k] + ' ×'];
            return [];
          });
          return rotate(i,kept[0]!, t('管口不能朝外，且必须与邻格相接。逐格排除后，✓ 必须接通，× 必须封闭。', '管口不能朝外，且必須與鄰格相接。逐格排除後，✓ 必須接通，× 必須封閉。',
            'No openings off-board. Neighboring ends must match. After elimination, ✓ must connect and × must close.',
            '外向きは禁止。隣と接続を合わせると ✓ は開、× は閉。') + '\n' + constraints.join('   '));
        }
      }
    }
    const step = game.hint();
    return step && rotate(step.index,solutionMasks[step.index]!,example() + '\n' +
      t('与邻格方向相容的候选 ', '與鄰格方向相容的候選 ', 'Locally compatible rotations ', '隣と接続可能な向き ') + domains[step.index]!.map(show).join(', '));
  }
}
