namespace PathHints {
  export function palisade(p: Palisade.PalisadePuzzle, marks: readonly number[], placementsOnly = false) {
    const {width:w,height:h,clues} = p;
    const m = new CountHints.Model(PathHints.endpoints(w,marks.length,e => Palisade.edgeCells(w,h,e)), marks, placementsOnly);
    clues.forEach((n,i) => {
      if (n < 0) return;
      const {borderWalls,edges} = Palisade.cellEdges(w,h,i);
      m.add(CountHints.cell(w,i) + ' ' + n + ' − ' + borderWalls + hintText(' 条外墙，内墙', ' 條外牆，內牆', ' border walls, inner walls', ' 外壁、内壁'), edges, n-borderWalls);
    });
    return m.choose(() => true, {
      source:p,
      rules:hintText('每个区域要连通，内部不能有墙，所有数字都要满足。区域面积为 ',
        '每個區域要連通，內部不能有牆，所有數字都要滿足。區域面積為 ',
        'Check wall counts, connectivity and no internal walls. Each region has area ',
        '壁の数、連結、内部の壁なしを満たし、各領域の面積は ') + p.regionSize,
      check:a => Palisade.countSolutions(w,h,p.regionSize,clues,1,5000,{edge:a.index,wall:a.on}),
    });
  }
}
