namespace GridHints {
  export function magnets(game: Magnets.Game) {
    const {width:w, height:h, slots, cellSlot, rowPos, rowNeg, colPos, colNeg} = game.puzzle;
    const variants = slots.flatMap(s => ([1,2,3] as const).map(v => ({s,v})));
    const name = (s: Magnets.Slot) => CountHints.cell(w,s.a) + '–' + CountHints.cell(w,s.b);
    const m = new CountHints.Model(variants.map(({s,v}) => name(s) + ' ' + ['','+−','−+','××'][v]),
      variants.map(({s,v}) => !game.marks[s.id] ? 0 : game.marks[s.id] === v ? 1 : 2));
    for (const s of slots) m.add(name(s) + hintText(' 的三种状态', ' 的三種狀態', ' of three states', ' の3状態'), [0,1,2].map(j => 3*s.id+j), 1);
    for (const sign of [1,-1]) {
      const pole = (i: number) => {
        const s = slots[cellSlot[i]!]!;
        return 3*s.id + (Magnets.poleAt(s,1,i) === sign ? 0 : 1);
      };
      const symbol = sign === 1 ? ' + ' : ' − ';
      GridHints.lines(w,h,(label,line,row,n) => {
        const need = (row ? (sign === 1 ? rowPos : rowNeg) : (sign === 1 ? colPos : colNeg))[n]!;
        if (need >= 0) m.add(label + symbol, line.map(pole), need);
      });
      cellSlot.forEach((s,i) => {
        for (const j of GridHints.neighbors(w,h,i)) if (j > i && cellSlot[j] !== s) {
          m.add(CountHints.cell(w,i) + '–' + CountHints.cell(w,j) + hintText(' 不能同极', ' 不能同極', ' no equal poles', ' 同極禁止') + symbol, [pole(i),pole(j)], [0,1]);
        }
      });
    }
    const step = m.choose((_,on) => on, {
      source:game.puzzle,
      rules:hintText('逐槽检查 +−、−+ 和中性三种状态，每行每列的正负极数要达标，且相邻两格不能同极。',
        '逐槽檢查 +−、−+ 和中性三種狀態，每行每列的正負極數要達標，且相鄰兩格不能同極。',
        'Test +−, −+ and neutral per slot, enforcing each line’s pole totals and excluding touching like poles.',
        '各枠の +−、−+、中性を調べ、行列の極数と同極の隣接禁止を守ります。'),
      check:a => Magnets.countSolutions(w,h,slots,rowPos,rowNeg,colPos,colNeg,1,22000,a),
    });
    if (!step) return null;
    const {s,v} = variants[step.index]!;
    return {...step, slotId:s.id, target:v};
  }
}
