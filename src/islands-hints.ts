namespace GridHints {
  export function islands(game: Islands.Game) {
    const {width:w, height:h, clues} = game.puzzle;
    const m = new CountHints.Model(CountHints.cells(w,h), game.marks);
    const islands = CountHints.ids(w*h).filter(i => clues[i]! > 0);
    clues.forEach((n,i) => {
      const near = GridHints.neighbors(w,h,i).filter(j => clues[j]! > 0);
      const distance = (j: number) => Math.abs(Math.floor(j/w) - Math.floor(i/w)) + Math.abs(j%w - i%w);
      if (n > 0) m.add(m.names[i] + hintText(' 数字格不能是海，黑格', ' 數字格不能是海，黑格', ' clue cannot be sea, black cells', ' 数字は島なので黒マス'), [i], 0);
      else if (near.length > 1 || near.some(j => clues[j] === 1)) {
        const label = near.map(j => m.names[j] + '=' + clues[j]).join(', ');
        m.add(label + hintText(' 不能连岛或扩展单格岛，黑格', ' 不能連島或擴展單格島，黑格',
          ' cannot join clues or extend a size-1 island, black cells', ' 島の連結・大きさ1の拡張は禁止、黒マス'), [i], 1);
      } else if (islands.every(j => distance(j) >= clues[j]!)) {
        m.add(m.names[i] + hintText(' 到每个数字的距离都不小于岛面积，黑格', ' 到每個數字的距離都不小於島面積，黑格',
          ' is too far from every clue (distance ≥ area), black cells', ' 全ての島までの距離が面積以上、黒マス'), [i], 1);
      }
      if (i%w < w-1 && i+w < w*h) m.add(m.names[i] + hintText(' 起的 2×2 黑格', ' 起的 2×2 黑格', ' black cells in 2×2', ' 起点の2×2の黒マス'),
        [i,i+1,i+w,i+w+1], [0,1,2,3]);
    });
    return m.choose(i => !clues[i], {
      source:game.puzzle,
      rules:hintText('每岛只能含一个面积相符的数字，海必须连通且不能出现 2×2 的海。', '每島只能含一個面積相符的數字，海必須連通且不能出現 2×2 的海。',
        'Each island must contain one matching size clue. The sea must be connected with no 2×2 sea block.',
        '各島に面積と一致する数字が1つ。海は連結し、2×2の海は禁止です。'),
      check:a => Islands.countSolutions(w,h,clues,1,5000,a),
    });
  }
}
