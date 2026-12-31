namespace PathHints {
  export function pearl(game: Pearl.Game, placementsOnly = false) {
    const {width:w,height:h,pearls} = game.puzzle;
    const pair = (e: number) => Pearl.edgeEndpoints(w,h,e);
    const m = new CountHints.Model(PathHints.endpoints(w,game.edges.length,pair), game.edges, placementsOnly);
    const groups = PathHints.incident(w*h,game.edges.length,pair);
    groups.forEach((edges,i) => {
      const color = pearls[i];
      const label = CountHints.cell(w,i);
      m.add(label + PathHints.line(), edges, color ? 2 : [0,2]);
      if (!color) return;
      for (const horizontal of [true,false]) {
        const axis = edges.filter(e => (e < Pearl.hEdgeCount(w,h)) === horizontal);
        const dir = horizontal ? ' ↔ ' : ' ↕ ';
        if (color === 1) {
          m.add(label + hintText(' 白珠直行', ' 白珠直行', ' white goes straight', ' 白は直進') + dir, axis, [0,2]);
        } else {
          m.add(label + hintText(' 黑珠转弯', ' 黑珠轉彎', ' black turns', ' 黒は曲がる') + dir, axis, 1);
          for (const e of axis) {
            const j = pair(e).find(k => k !== i)!;
            if (pearls[j] === 2 || !groups[j]!.some(f => f !== e && (f < Pearl.hEdgeCount(w,h)) === horizontal)) {
              m.add(label + ' → ' + CountHints.cell(w,j) + hintText(' 黑珠后不能再直行一格，连线', ' 黑珠後不能再直行一格，連線',
                ' cannot continue straight after black, lines', ' 黒の隣で直進不可、線'), [e], 0);
            }
          }
        }
      }
    });
    return m.choose(() => true, {
      source:game.puzzle,
      rules:hintText('单环过黑珠时转弯且两侧直行，过白珠时直行且至少一侧转弯。',
        '單環過黑珠時轉彎且兩側直行，過白珠時直行且至少一側轉彎。',
        'One loop must turn at black and go straight on both sides, and go straight at white with a turn next to it.',
        '単一ループで黒は曲がり両隣は直進。白は直進し隣の少なくとも一方で曲がります。'),
      check:a => Pearl.countSolutions(w,h,pearls,1,5000,a),
    });
  }
}
