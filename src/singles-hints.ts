namespace GridHints {
  export function singles(game: Singles.Game, placementsOnly = false): Singles.Deduction | null {
    const {size:n, numbers} = game.puzzle;
    const m = new CountHints.Model(CountHints.cells(n,n), game.marks, placementsOnly);
    GridHints.lines(n,n,(label,line) => {
      for (const v of new Set(line.map(i => numbers[i]))) {
        const group = line.filter(i => numbers[i] === v);
        if (group.length > 1) m.add(label + hintText(' 重复数字中涂黑的 ', ' 重複數字中塗黑的 ', ' shaded copies of ', ' 同じ数字の黒マス ') + v + ' ',
          group, [group.length-1, group.length]);
      }
    });
    GridHints.noTouch(m,n,n,false,hintText('相邻黑格', '相鄰黑格', 'Touching black cells', '隣接する黒マス'));
    const step = m.choose(() => true, {
      source:game.puzzle,
      rules:hintText('每行每列的白格不能重数，黑格不能相邻，所有白格必须上下左右连通。',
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
      for (const j of GridHints.neighbors(n,n,i)) {
        if (j <= i || game.marks[j] !== 1) continue;
        if (![i,j].every(index => Singles.countSolutions(n,numbers,1,22000,{index,on:true}).count)) continue;
        const a = CountHints.cell(n,i), b = CountHints.cell(n,j);
        return {index:j, on:false, kind:'conditional', reason:hintText(
          `${a} 和 ${b} 分别涂黑都有解，但相邻格不能同时涂黑。若保留 ${a} 的黑格，${b} 就必须留白。`,
          `${a} 和 ${b} 分別塗黑都有解，但相鄰格不能同時塗黑。若保留 ${a} 的黑格，${b} 就必須留白。`,
          `Either ${a} or ${b} can be shaded in a solution, but adjacent cells cannot both be shaded. Keeping ${a} shaded forces ${b} white.`,
          `${a} と ${b} はそれぞれ黒にできる解がありますが、隣接するため同時に黒にはできません。${a} を黒のままにするなら ${b} は白です。`
        )};
      }
    }
    return step;
  }
}
