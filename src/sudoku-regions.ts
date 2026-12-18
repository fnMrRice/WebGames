const positions = Array.from({length:81}, (_, i) => i);
const edges = positions.map(adjacentCells);

// Keep the area of each region constant by trading two boundary cells.
// The cells being traded need not touch each other.
function randomRegions(rng: () => number): string | undefined {
  const ids = positions.map(Sudoku.box);
  let accepted = 0;
  for (let round = 0; round < 400 && accepted < 42; round++) {
    const i = Math.floor(rng() * 81);
    const neighbors = edges[i]!;
    const j = neighbors[Math.floor(rng() * neighbors.length)]!;
    const a = ids[i]!, b = ids[j]!;
    if (a === b) continue;
    const options = positions.filter(k => k !== j && ids[k] === b &&
      edges[k]!.some(p => p !== i && ids[p] === a));
    if (!options.length) continue;
    const k = options[Math.floor(rng() * options.length)]!;
    ids[i] = b;
    ids[k] = a;
    if ([a,b].every(id => connectedRegion(positions.filter(p => ids[p] === id)))) {
      accepted++;
    } else {
      ids[i] = a;
      ids[k] = b;
    }
  }
  // Remove unchanged boxes and renumber by the first cell in reading order.
  const order = [...new Set(ids)];
  for (const region of order) {
    const cells = positions.filter(i => ids[i] === region);
    if (new Set(cells.map(Sudoku.box)).size < 2) return;
    if (Math.max(...cells.map(Sudoku.row)) - Math.min(...cells.map(Sudoku.row)) === 2 &&
        Math.max(...cells.map(Sudoku.col)) - Math.min(...cells.map(Sudoku.col)) === 2) return;
  }
  return ids.map(n => order.indexOf(n)).join('');
}
