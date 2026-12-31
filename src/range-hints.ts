namespace GridHints {
  export function range(p: RangePuzzle.RangePuzzle, marks: readonly number[], placementsOnly = false) {
    const {width:w, height:h, clues} = p;
    const m = new CountHints.Model(CountHints.cells(w,h), marks, placementsOnly);
    GridHints.noTouch(m,w,h,false,hintText('相邻黑格', '相鄰黑格', 'Touching walls', '隣接する黒マス'));
    clues.forEach((n,i) => {
      if (n <= 0) return;
      m.add(CountHints.cell(w,i) + hintText(' 数字为白，黑格', ' 數字為白，黑格', ' white clue, walls', ' 数字は白、黒マス'), [i], 0);
      clues.forEach((v,j) => {
        if (v > 0 || (j%w !== i%w && Math.floor(j/w) !== Math.floor(i/w))) return;
        const max = RangePuzzle.countVisible(w,h,i,k => k === j);
        const min = RangePuzzle.countVisible(w,h,i,k => !clues[k] && k !== j);
        const label = CountHints.cell(w,i) + '=' + n + ', ' + CountHints.cell(w,j);
        if (max < n) m.add(label + hintText(' 若为黑，最多可见 ', ' 若為黑，最多可見 ', ' as wall leaves at most ', ' が黒なら見えるのは最大 ') +
          max + ' < ' + n + hintText('，黑格', '，黑格', ', walls', '、黒マス'), [j], 0);
        if (min > n) m.add(label + hintText(' 若为白，至少可见 ', ' 若為白，至少可見 ', ' as white shows at least ', ' が白なら最低でも ') +
          min + ' > ' + n + hintText('，黑格', '，黑格', ', walls', '、黒マス'), [j], 1);
      });
    });
    return m.choose(i => !clues[i], {
      source:p,
      rules:hintText('黑格不能相邻，白格必须连通，每条视线在第一面墙处截止。', '黑格不能相鄰，白格必須連通，每條視線在第一面牆處截止。',
        'Walls cannot touch. White cells must connect, and the first wall stops each sight line.',
        '黒マスは隣接禁止。白マスは連結し、視線は最初の壁までです。'),
      check:a => RangePuzzle.countSolutions(w,h,clues,1,5000,a),
    });
  }
}
