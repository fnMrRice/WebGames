namespace GridHints {
  export function mosaic(game: Mosaic.Game) {
    const {width:w, height:h, clues} = game.puzzle;
    const m = new CountHints.Model(CountHints.cells(w,h), game.marks);
    clues.forEach((n,i) => {
      if (n >= 0) m.add(m.names[i] + hintText(' 及周围的黑格', ' 及周圍的黑格', ' black cells in its 3×3 area', ' を含む周囲の黒マス'),
        [i, ...GridHints.neighbors(w,h,i,true)], n);
    });
    return m.choose(() => true, {
      source:game.puzzle,
      rules:hintText('每个数字都要等于自身及周围八格的黑格总数。', '每個數字都要等於自身及周圍八格的黑格總數。',
        'Every 3×3 dark count must match its center clue, including the center.', '数字は自身を含む周囲の黒マス数と一致する必要があります。'),
      check:a => Mosaic.countSolutions(w,h,clues,1,5000,a),
    });
  }
}
