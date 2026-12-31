namespace GridHints {
  const {ids} = CountHints;

  export function neighbors(w: number, h: number, i: number, diag = false) {
    return (diag ? PuzzleCore.DIRS8 : PuzzleCore.DIRS4).flatMap(([dr, dc]) => {
      const r = Math.floor(i / w) + dr, c = i % w + dc;
      return r >= 0 && r < h && c >= 0 && c < w ? [r * w + c] : [];
    });
  }

  export function lines(w: number, h: number, add: (label: string, line: number[], row: boolean, n: number) => void) {
    for (let r = 0; r < h; r++) add('R' + (r + 1), ids(w).map(c => r*w+c), true, r);
    for (let c = 0; c < w; c++) add('C' + (c + 1), ids(h).map(r => r*w+c), false, c);
  }

  export function atLeastOne(group: number[]) { return ids(group.length).map(n => n + 1); }

  export function noTouch(m: CountHints.Model, w: number, h: number, diag: boolean, what: string) {
    m.names.forEach((name, i) => {
      for (const j of neighbors(w, h, i, diag)) {
        if (i < j) m.add(what + ' ' + name + ' + ' + m.names[j] + ' ', [i, j], [0,1]);
      }
    });
  }
}
