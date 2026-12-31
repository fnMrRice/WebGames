namespace GridHints {
  export function rectangles(game: Rectangles.Game) {
    const {width:w, height:h, clues} = game.puzzle;
    const rects = Rectangles.candidates(w,h,clues).cands.flat();
    const names = rects.map(r => CountHints.cell(w,r.r1*w+r.c1) + '–' + CountHints.cell(w,r.r2*w+r.c2));
    const m = new CountHints.Model(names, rects.map(r => game.rects.some(s => Rectangles.rectsEqual(r,s)) ? 1 : 0));
    for (let i = 0; i < w*h; i++) {
      const group = CountHints.ids(rects.length).filter(j => {
        const r = rects[j]!;
        return r.r1 <= Math.floor(i/w) && r.r2 >= Math.floor(i/w) && r.c1 <= i%w && r.c2 >= i%w;
      });
      m.add(CountHints.cell(w,i) + hintText(' 由面积相符、只含一个数字的矩形覆盖，矩形', ' 由面積相符、只含一個數字的矩形覆蓋，矩形',
        ' covered by a rectangle with one matching area clue, rectangles', ' 数字1つと面積が一致する長方形で覆う、長方形'), group, 1);
    }
    const step = m.choose((_,on) => on, {
      source:game.puzzle,
      rules:hintText('每个数字对应一个等面积矩形，矩形之间不重叠且铺满棋盘。','每個數字對應一個等面積矩形，矩形之間不重疊且鋪滿棋盤。',
        'Use one matching rectangle per clue and cover the board without overlaps.','各数字と面積が一致する長方形で盤を重なりなく覆います。'),
      check:a => Rectangles.countSolutions(w,h,clues,1,25000,{rect:rects[a.index]!,on:a.on}),
    });
    if (!step) return null;
    const rect = rects[step.index]!;
    return {...step, rect, area:Rectangles.rectArea(rect)};
  }
}
