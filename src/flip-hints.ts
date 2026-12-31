namespace GridHints {
  export function flip(game: Flip.Game) {
    const {size:n} = game.puzzle;
    const taps = Flip.solveGF2(n, game.board);
    if (!taps?.length) return null;
    const list = taps.map(i => CountHints.cell(n,i)).join(', ');
    const reason = hintText('每次翻转自身和上下左右。暗格要翻奇数次，亮格要翻偶数次。比较所有满足奇偶条件的组合，最少点击 ',
      '每次翻轉自身和上下左右。暗格要翻奇數次，亮格要翻偶數次。比較所有符合奇偶條件的組合，最少點擊 ',
      'A tap flips itself and its four neighbors. Dark cells need odd flips, lit cells even. Comparing all parity solutions, minimum taps = ',
      '押すと自身と上下左右が反転。暗いマスは奇数回、明るいマスは偶数回の反転が必要です。全解を比較した最少回数は ') + taps.length + '\n' + list;
    return {index:taps[0]!, reason};
  }
}
