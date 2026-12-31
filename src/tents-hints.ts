namespace GridHints {
  export function tents(game: Tents.Game, placementsOnly = false) {
    const {width:w, height:h, trees, rowClues, colClues} = game.puzzle;
    const m = new CountHints.Model(CountHints.cells(w,h), game.marks, placementsOnly);
    GridHints.lines(w,h,(label, line, row, n) => m.add(label + hintText(' 帐篷', ' 帳篷', ' tents', ' テント'),
      line.filter(i => !trees[i]), (row ? rowClues : colClues)[n]!));
    trees.forEach((tree, i) => {
      const near = GridHints.neighbors(w,h,i);
      if (tree) {
        const sites = near.filter(j => !trees[j]);
        m.add(m.names[i] + hintText(' 树旁帐篷', ' 樹旁帳篷', ' tents beside tree', ' 木の隣のテント'), sites, GridHints.atLeastOne(sites));
      } else if (!near.some(j => trees[j])) {
        m.add(m.names[i] + hintText(' 四邻无树，帐篷', ' 四鄰無樹，帳篷', ' has no adjacent tree, tents', ' 隣に木がないのでテント'), [i], 0);
      }
    });
    GridHints.noTouch(m,w,h,true,hintText('相邻帐篷', '相鄰帳篷', 'Touching tents', '隣接するテント'));
    return m.choose(i => !trees[i], {
      source:game.puzzle,
      rules:hintText('按行列数量摆放互不接触的帐篷，每棵树都要配到一个不同的相邻帐篷。',
        '按行列數量擺放互不接觸的帳篷，每棵樹都要配到一個不同的相鄰帳篷。',
        'Respect the row and column counts, keep tents apart and match every tree to a distinct adjacent tent.',
        '行列の数とテントの隣接禁止を守り、各木に別々の隣接テントを割り当てます。'),
      check:a => Tents.countSolutions(w,h,trees,rowClues,colClues,1,30000,a),
    });
  }
}
