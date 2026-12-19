namespace GridHints {
  const {cell, cells, ids, Model} = CountHints;
  const t = hintText;

  function neighbors(w: number, h: number, i: number, diag = false) {
    return (diag ? PuzzleCore.DIRS8 : PuzzleCore.DIRS4).flatMap(([dr, dc]) => {
      const r = Math.floor(i / w) + dr, c = i % w + dc;
      return r >= 0 && r < h && c >= 0 && c < w ? [r * w + c] : [];
    });
  }

  function lines(w: number, h: number, add: (label: string, line: number[], row: boolean, n: number) => void) {
    for (let r = 0; r < h; r++) add('R' + (r + 1), ids(w).map(c => r*w+c), true, r);
    for (let c = 0; c < w; c++) add('C' + (c + 1), ids(h).map(r => r*w+c), false, c);
  }

  function atLeastOne(group: number[]) { return ids(group.length).map(n => n + 1); }

  function noTouch(m: CountHints.Model, w: number, h: number, diag: boolean, what: string) {
    m.names.forEach((name, i) => {
      for (const j of neighbors(w, h, i, diag)) {
        if (i < j) m.add(what + ' ' + name + ' + ' + m.names[j] + ' ', [i, j], [0,1]);
      }
    });
  }

  export function lightup(game: LightUp.Game, placementsOnly = false) {
    const {width:w, height:h, cells:board} = game.puzzle;
    const m = new Model(cells(w,h), game.marks, placementsOnly);
    const white = (i: number) => board[i] === -2;
    board.forEach((v, i) => {
      if (v >= 0) m.add(m.names[i] + t(' 邻接灯泡', ' 相鄰燈泡', ' adjacent bulbs', ' の隣の電球'), neighbors(w,h,i).filter(white), v);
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
        if (ray.length > 1 && dr+dc > 0) m.add(t('直线上互见的灯泡 ', '直線上互見的燈泡 ', 'Mutually visible bulbs ', '見通せる電球 ') +
          m.names[i] + '–' + m.names[ray[ray.length-1]!] + ' ', ray, [0,1]);
      }
      m.add(t('能照亮 ', '能照亮 ', 'Bulbs lighting ', '照らす電球 ') + m.names[i] + ' ', visible, atLeastOne(visible));
    });
    return m.choose(white, {
      source:game.puzzle,
      rules:t('每个白格必须被照亮，灯泡不能互相照射，数字墙的相邻灯数必须恰好达标。',
        '每個白格必須被照亮，燈泡不能互相照射，數字牆的相鄰燈數必須恰好達標。',
        'All white squares need light, bulbs cannot see each other and numbered walls must have exactly the indicated number of bulbs.',
        '全ての白マスを照らし、電球同士が向き合わず、壁の数字に一致する配置を調べます。'),
      check:a => LightUp.countSolutions(w,h,board,1,25000,a),
    });
  }

  export function tents(game: Tents.Game, placementsOnly = false) {
    const {width:w, height:h, trees, rowClues, colClues} = game.puzzle;
    const m = new Model(cells(w,h), game.marks, placementsOnly);
    lines(w,h,(label, line, row, n) => m.add(label + t(' 帐篷', ' 帳篷', ' tents', ' テント'),
      line.filter(i => !trees[i]), (row ? rowClues : colClues)[n]!));
    trees.forEach((tree, i) => {
      const near = neighbors(w,h,i);
      if (tree) {
        const sites = near.filter(j => !trees[j]);
        m.add(m.names[i] + t(' 树旁帐篷', ' 樹旁帳篷', ' tents beside tree', ' 木の隣のテント'), sites, atLeastOne(sites));
      } else if (!near.some(j => trees[j])) {
        m.add(m.names[i] + t(' 四邻无树，帐篷', ' 四鄰無樹，帳篷', ' has no adjacent tree, tents', ' 隣に木がないのでテント'), [i], 0);
      }
    });
    noTouch(m,w,h,true,t('相邻帐篷', '相鄰帳篷', 'Touching tents', '隣接するテント'));
    return m.choose(i => !trees[i], {
      source:game.puzzle,
      rules:t('按行列数量摆放互不接触的帐篷，每棵树都要配到一个不同的相邻帐篷。',
        '按行列數量擺放互不接觸的帳篷，每棵樹都要配到一個不同的相鄰帳篷。',
        'Respect the row and column counts, keep tents apart and match every tree to a distinct adjacent tent.',
        '行列の数とテントの隣接禁止を守り、各木に別々の隣接テントを割り当てます。'),
      check:a => Tents.countSolutions(w,h,trees,rowClues,colClues,1,30000,a),
    });
  }

  export function mosaic(game: Mosaic.Game) {
    const {width:w, height:h, clues} = game.puzzle;
    const m = new Model(cells(w,h), game.marks);
    clues.forEach((n,i) => {
      if (n >= 0) m.add(m.names[i] + t(' 及周围的黑格', ' 及周圍的黑格', ' black cells in its 3×3 area', ' を含む周囲の黒マス'),
        [i, ...neighbors(w,h,i,true)], n);
    });
    return m.choose(() => true, {
      source:game.puzzle,
      rules:t('每个数字都要等于自身及周围八格的黑格总数。', '每個數字都要等於自身及周圍八格的黑格總數。',
        'Every 3×3 dark count must match its center clue, including the center.', '数字は自身を含む周囲の黒マス数と一致する必要があります。'),
      check:a => Mosaic.countSolutions(w,h,clues,1,5000,a),
    });
  }

  export function islands(game: Islands.Game) {
    const {width:w, height:h, clues} = game.puzzle;
    const m = new Model(cells(w,h), game.marks);
    const islands = ids(w*h).filter(i => clues[i]! > 0);
    clues.forEach((n,i) => {
      const near = neighbors(w,h,i).filter(j => clues[j]! > 0);
      const distance = (j: number) => Math.abs(Math.floor(j/w) - Math.floor(i/w)) + Math.abs(j%w - i%w);
      if (n > 0) m.add(m.names[i] + t(' 数字格不能是海，黑格', ' 數字格不能是海，黑格', ' clue cannot be sea, black cells', ' 数字は島なので黒マス'), [i], 0);
      else if (near.length > 1 || near.some(j => clues[j] === 1)) {
        const label = near.map(j => m.names[j] + '=' + clues[j]).join(', ');
        m.add(label + t(' 不能连岛或扩展单格岛，黑格', ' 不能連島或擴展單格島，黑格',
          ' cannot join clues or extend a size-1 island, black cells', ' 島の連結・大きさ1の拡張は禁止、黒マス'), [i], 1);
      } else if (islands.every(j => distance(j) >= clues[j]!)) {
        m.add(m.names[i] + t(' 到每个数字的距离都不小于岛面积，黑格', ' 到每個數字的距離都不小於島面積，黑格',
          ' is too far from every clue (distance ≥ area), black cells', ' 全ての島までの距離が面積以上、黒マス'), [i], 1);
      }
      if (i%w < w-1 && i+w < w*h) m.add(m.names[i] + t(' 起的 2×2 黑格', ' 起的 2×2 黑格', ' black cells in 2×2', ' 起点の2×2の黒マス'),
        [i,i+1,i+w,i+w+1], [0,1,2,3]);
    });
    return m.choose(i => !clues[i], {
      source:game.puzzle,
      rules:t('每岛只能含一个面积相符的数字，海必须连通且不能出现 2×2 的海。', '每島只能含一個面積相符的數字，海必須連通且不能出現 2×2 的海。',
        'Each island must contain one matching size clue. The sea must be connected with no 2×2 sea block.',
        '各島に面積と一致する数字が1つ。海は連結し、2×2の海は禁止です。'),
      check:a => Islands.countSolutions(w,h,clues,1,5000,a),
    });
  }

  export function singles(game: Singles.Game, placementsOnly = false): Singles.Deduction | null {
    const {size:n, numbers} = game.puzzle;
    const m = new Model(cells(n,n), game.marks, placementsOnly);
    lines(n,n,(label,line) => {
      for (const v of new Set(line.map(i => numbers[i]))) {
        const group = line.filter(i => numbers[i] === v);
        if (group.length > 1) m.add(label + t(' 重复数字中涂黑的 ', ' 重複數字中塗黑的 ', ' shaded copies of ', ' 同じ数字の黒マス ') + v + ' ',
          group, [group.length-1, group.length]);
      }
    });
    noTouch(m,n,n,false,t('相邻黑格', '相鄰黑格', 'Touching black cells', '隣接する黒マス'));
    const step = m.choose(() => true, {
      source:game.puzzle,
      rules:t('每行每列的白格不能重数，黑格不能相邻，所有白格必须上下左右连通。',
        '每行每列的白格不能重數，黑格不能相鄰，所有白格必須上下左右連通。',
        'White digits cannot repeat in a row or column. Shaded squares cannot touch and all white squares must stay connected.',
        '行列の白マスは重複不可。黒マスは隣接せず、白マスは全て連結します。'),
      check:a => Singles.countSolutions(n,numbers,1,22000,a),
    });
    if (step && game.marks[step.index]) return step;
    // Either shade may be valid on its own. Resolve their conflict without
    // claiming the puzzle forces one particular choice.
    for (const [i, mark] of game.marks.entries()) {
      if (mark !== 1) continue;
      for (const j of neighbors(n,n,i)) {
        if (j <= i || game.marks[j] !== 1) continue;
        if (![i,j].every(index => Singles.countSolutions(n,numbers,1,22000,{index,on:true}).count)) continue;
        const a = cell(n,i), b = cell(n,j);
        return {index:j, on:false, kind:'conditional', reason:t(
          `${a} 和 ${b} 分别涂黑都有解，但相邻格不能同时涂黑。若保留 ${a} 的黑格，${b} 就必须留白。`,
          `${a} 和 ${b} 分別塗黑都有解，但相鄰格不能同時塗黑。若保留 ${a} 的黑格，${b} 就必須留白。`,
          `Either ${a} or ${b} can be shaded in a solution, but adjacent cells cannot both be shaded. Keeping ${a} shaded forces ${b} white.`,
          `${a} と ${b} はそれぞれ黒にできる解がありますが、隣接するため同時に黒にはできません。${a} を黒のままにするなら ${b} は白です。`
        )};
      }
    }
    return step;
  }

  export function stars(game: Stars.Game, placementsOnly = false) {
    const {size:n, regions} = game.puzzle;
    const m = new Model(cells(n,n), game.marks, placementsOnly);
    lines(n,n,(label,line) => m.add(label + ' ★ ', line, 1));
    for (const region of new Set(regions)) {
      const group = ids(n*n).filter(i => regions[i] === region);
      m.add(m.names[group[0]!] + t(' 所在区域 ★ ', ' 所在區域 ★ ', ' region ★ ', ' の領域 ★ '), group, 1);
    }
    noTouch(m,n,n,true,t('相邻星星', '相鄰星星', 'Touching stars', '隣接する星'));
    return m.choose(() => true, {
      source:game.puzzle,
      rules:t('逐行放置一颗星，排除同列、同区或相邻的位置。', '逐行放置一顆星，排除同列、同區或相鄰的位置。',
        'Place one star per row, excluding occupied columns, occupied regions and touching positions.',
        '各行に星を1つ置き、同じ列・領域と隣接する位置を除きます。'),
      check:a => Stars.countSolutions(n,regions,1,20000,a),
    });
  }

  export function rectangles(game: Rectangles.Game) {
    const {width:w, height:h, clues} = game.puzzle;
    const rects = Rectangles.candidates(w,h,clues).cands.flat();
    const names = rects.map(r => cell(w,r.r1*w+r.c1) + '–' + cell(w,r.r2*w+r.c2));
    const m = new Model(names, rects.map(r => game.rects.some(s => Rectangles.rectsEqual(r,s)) ? 1 : 0));
    for (let i = 0; i < w*h; i++) {
      const group = ids(rects.length).filter(j => {
        const r = rects[j]!;
        return r.r1 <= Math.floor(i/w) && r.r2 >= Math.floor(i/w) && r.c1 <= i%w && r.c2 >= i%w;
      });
      m.add(cell(w,i) + t(' 由面积相符、只含一个数字的矩形覆盖，矩形', ' 由面積相符、只含一個數字的矩形覆蓋，矩形',
        ' covered by a rectangle with one matching area clue, rectangles', ' 数字1つと面積が一致する長方形で覆う、長方形'), group, 1);
    }
    const step = m.choose((_,on) => on, {
      source:game.puzzle,
      rules:t('每个数字对应一个等面积矩形，矩形之间不重叠且铺满棋盘。','每個數字對應一個等面積矩形，矩形之間不重疊且鋪滿棋盤。',
        'Use one matching rectangle per clue and cover the board without overlaps.','各数字と面積が一致する長方形で盤を重なりなく覆います。'),
      check:a => Rectangles.countSolutions(w,h,clues,1,25000,{rect:rects[a.index]!,on:a.on}),
    });
    if (!step) return null;
    const rect = rects[step.index]!;
    return {...step, rect, area:Rectangles.rectArea(rect)};
  }

  export function dominosa(game: Dominosa.Game) {
    const {width:w, height:h, grid} = game.puzzle;
    const pairs = grid.flatMap((_,a) => neighbors(w,h,a).filter(b => b > a).map(b => ({a,b})));
    const key = (a: number,b: number) => [grid[a],grid[b]].sort().join('·');
    const m = new Model(pairs.map(({a,b}) => cell(w,a) + '–' + cell(w,b) + ' (' + key(a,b) + ')'),
      pairs.map(({a,b}) => game.partner[a] === b ? 1 : game.barriers.has(Dominosa.edgeKey(a,b)) ? 2 : 0));
    const all = ids(pairs.length);
    const types = pairs.map(({a,b}) => key(a,b));
    for (const type of new Set(types)) m.add(type + t(' 骨牌', ' 骨牌', ' domino', ' ドミノ'), all.filter(j => types[j] === type), 1);
    grid.forEach((_,i) => m.add(cell(w,i) + t(' 所属骨牌', ' 所屬骨牌', ' covering domino', ' を覆うドミノ'),
      all.filter(j => pairs[j]!.a === i || pairs[j]!.b === i), 1));
    const step = m.choose((i,on) => on || m.marks[i] === 1, {
      source:game.puzzle,
      rules:t('每种点数组合恰用一次，每格恰好配对一次。','每種點數組合恰用一次，每格恰好配對一次。',
        'Use each domino type and cover each cell exactly once.','各種類のドミノを1回ずつ使い、全マスを覆います。'),
      check:a => Dominosa.countSolutions(game.puzzle.maxNum,w,h,grid,1,22000,{pair:pairs[a.index]!,on:a.on}),
    });
    return step && {...step, ...pairs[step.index]!};
  }

  export function magnets(game: Magnets.Game) {
    const {width:w, height:h, slots, cellSlot, rowPos, rowNeg, colPos, colNeg} = game.puzzle;
    const variants = slots.flatMap(s => ([1,2,3] as const).map(v => ({s,v})));
    const name = (s: Magnets.Slot) => cell(w,s.a) + '–' + cell(w,s.b);
    const m = new Model(variants.map(({s,v}) => name(s) + ' ' + ['','+−','−+','××'][v]),
      variants.map(({s,v}) => !game.marks[s.id] ? 0 : game.marks[s.id] === v ? 1 : 2));
    for (const s of slots) m.add(name(s) + t(' 的三种状态', ' 的三種狀態', ' of three states', ' の3状態'), [0,1,2].map(j => 3*s.id+j), 1);
    for (const sign of [1,-1]) {
      const pole = (i: number) => {
        const s = slots[cellSlot[i]!]!;
        return 3*s.id + (Magnets.poleAt(s,1,i) === sign ? 0 : 1);
      };
      const symbol = sign === 1 ? ' + ' : ' − ';
      lines(w,h,(label,line,row,n) => {
        const need = (row ? (sign === 1 ? rowPos : rowNeg) : (sign === 1 ? colPos : colNeg))[n]!;
        if (need >= 0) m.add(label + symbol, line.map(pole), need);
      });
      cellSlot.forEach((s,i) => {
        for (const j of neighbors(w,h,i)) if (j > i && cellSlot[j] !== s) {
          m.add(cell(w,i) + '–' + cell(w,j) + t(' 不能同极', ' 不能同極', ' no equal poles', ' 同極禁止') + symbol, [pole(i),pole(j)], [0,1]);
        }
      });
    }
    const step = m.choose((_,on) => on, {
      source:game.puzzle,
      rules:t('逐槽检查 +−、−+ 和中性三种状态，每行每列的正负极数要达标，且相邻两格不能同极。',
        '逐槽檢查 +−、−+ 和中性三種狀態，每行每列的正負極數要達標，且相鄰兩格不能同極。',
        'Test +−, −+ and neutral per slot, enforcing each line’s pole totals and excluding touching like poles.',
        '各枠の +−、−+、中性を調べ、行列の極数と同極の隣接禁止を守ります。'),
      check:a => Magnets.countSolutions(w,h,slots,rowPos,rowNeg,colPos,colNeg,1,22000,a),
    });
    if (!step) return null;
    const {s,v} = variants[step.index]!;
    return {...step, slotId:s.id, target:v};
  }

  export function range(p: RangePuzzle.RangePuzzle, marks: readonly number[], placementsOnly = false) {
    const {width:w, height:h, clues} = p;
    const m = new Model(cells(w,h), marks, placementsOnly);
    noTouch(m,w,h,false,t('相邻黑格', '相鄰黑格', 'Touching walls', '隣接する黒マス'));
    clues.forEach((n,i) => {
      if (n <= 0) return;
      m.add(cell(w,i) + t(' 数字为白，黑格', ' 數字為白，黑格', ' white clue, walls', ' 数字は白、黒マス'), [i], 0);
      clues.forEach((v,j) => {
        if (v > 0 || (j%w !== i%w && Math.floor(j/w) !== Math.floor(i/w))) return;
        const max = RangePuzzle.countVisible(w,h,i,k => k === j);
        const min = RangePuzzle.countVisible(w,h,i,k => !clues[k] && k !== j);
        const label = cell(w,i) + '=' + n + ', ' + cell(w,j);
        if (max < n) m.add(label + t(' 若为黑，最多可见 ', ' 若為黑，最多可見 ', ' as wall leaves at most ', ' が黒なら見えるのは最大 ') +
          max + ' < ' + n + t('，黑格', '，黑格', ', walls', '、黒マス'), [j], 0);
        if (min > n) m.add(label + t(' 若为白，至少可见 ', ' 若為白，至少可見 ', ' as white shows at least ', ' が白なら最低でも ') +
          min + ' > ' + n + t('，黑格', '，黑格', ', walls', '、黒マス'), [j], 1);
      });
    });
    return m.choose(i => !clues[i], {
      source:p,
      rules:t('黑格不能相邻，白格必须连通，每条视线在第一面墙处截止。', '黑格不能相鄰，白格必須連通，每條視線在第一面牆處截止。',
        'Walls cannot touch. White cells must connect, and the first wall stops each sight line.',
        '黒マスは隣接禁止。白マスは連結し、視線は最初の壁までです。'),
      check:a => RangePuzzle.countSolutions(w,h,clues,1,5000,a),
    });
  }

  export function flip(game: Flip.Game) {
    const {size:n} = game.puzzle;
    const taps = Flip.solveGF2(n, game.board);
    if (!taps?.length) return null;
    const list = taps.map(i => cell(n,i)).join(', ');
    const reason = t('每次翻转自身和上下左右。暗格要翻奇数次，亮格要翻偶数次。比较所有满足奇偶条件的组合，最少点击 ',
      '每次翻轉自身和上下左右。暗格要翻奇數次，亮格要翻偶數次。比較所有符合奇偶條件的組合，最少點擊 ',
      'A tap flips itself and its four neighbors. Dark cells need odd flips, lit cells even. Comparing all parity solutions, minimum taps = ',
      '押すと自身と上下左右が反転。暗いマスは奇数回、明るいマスは偶数回の反転が必要です。全解を比較した最少回数は ') + taps.length + '\n' + list;
    return {index:taps[0]!, reason};
  }
}
