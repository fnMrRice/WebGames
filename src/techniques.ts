type Technique =
  | 'pointing' | 'claiming'
  | 'nakedPair' | 'nakedTriple' | 'nakedQuad'
  | 'hiddenPair' | 'hiddenTriple' | 'hiddenQuad'
  | 'xWing' | 'swordfish' | 'jellyfish'
  | 'skyscraper' | 'kite' | 'xyWing' | 'xyzWing' | 'wWing'
  | 'colorTrap' | 'colorWrap' | 'rectangle';

interface Removal { i: number; n: Digit }
interface Elimination {
  type: 'elimination';
  method: Technique;
  digits: Digit[];
  primary: number[];
  secondary: number[];
  candidates: readonly number[];
  removals: Removal[];
}
type Deduction = Hint | Elimination;

function* combinations<T>(list: readonly T[], size: number, start = 0): Generator<T[]> {
  for (let i = start; i <= list.length - size; i++) {
    if (size === 1) yield [list[i]!];
    else for (const tail of combinations(list, size - 1, i + 1)) yield [list[i]!, ...tail];
  }
}

// One productive example per technique, computed from verified candidates only.
// A region is always a unit supplied by the puzzle, including on jigsaw boards.
function findEliminations(rules: typeof Sudoku, masks: readonly number[]): Elimination[] {
  const { units, digits, bits, peers, box } = rules;
  const possible = masks.map(mask => bits[mask]!);
  const cells = units.slice(0, 9).flat().filter(i => masks[i]);
  const sees = (i: number, j: number) => peers[i]!.includes(j);
  const spots = units.map(unit => digits.map(n => unit.filter(i => masks[i]! & (1 << n))));
  const positions = (g: number, n: Digit) => spots[g]![n - 1]!;
  const results = new Map<Technique, Elimination>();
  function add(method: Technique, digits: Digit[], primary: number[], secondary: number[],
               targets: readonly number[], remove: number) {
    if (results.has(method)) return;
    const removals = targets.flatMap(i => bits[masks[i]! & remove]!.map(n => ({ i, n })));
    if (removals.length) results.set(method, {
      type: 'elimination', method, digits, primary, secondary, candidates: masks, removals
    });
  }

  for (const n of digits) {
    for (let g = 0; g < 27; g++) {
      const points = positions(g, n);
      if (points.length < 2) continue;
      const first = points[0]!;
      const cross = g < 18 ? [18 + box(first)] : [rules.row(first), 9 + rules.col(first)];
      for (const h of cross) {
        if (points.every(i => units[h]!.includes(i))) {
          add(g < 18 ? 'claiming' : 'pointing', [n], points, [],
            positions(h,n).filter(i => !points.includes(i)), 1 << n);
        }
      }
    }
  }

  const naked = ['nakedPair', 'nakedTriple', 'nakedQuad'] as const;
  const hidden = ['hiddenPair', 'hiddenTriple', 'hiddenQuad'] as const;
  const fish = ['xWing', 'swordfish', 'jellyfish'] as const;
  for (const k of [2,3,4]) {
    const visible = naked[k-2]!, concealed = hidden[k-2]!;
    for (const [g, unit] of units.entries()) {
      if (!results.has(visible)) {
        const small = unit.filter(i => possible[i]!.length >= 2 && possible[i]!.length <= k);
        for (const group of combinations(small, k)) {
          const union = group.reduce((mask,i) => mask | masks[i]!, 0);
          if (bits[union]!.length !== k) continue;
          add(visible, bits[union]!, group, [], unit.filter(i => !group.includes(i)), union);
          if (results.has(visible)) break;
        }
      }
      if (!results.has(concealed)) {
        const rare = digits.filter(n => positions(g,n).length >= 2 && positions(g,n).length <= k);
        for (const group of combinations(rare,k)) {
          const places = [...new Set(group.flatMap(n => positions(g,n)))];
          if (places.length !== k) continue;
          const keep = group.reduce<number>((mask,n) => mask | (1 << n), 0);
          add(concealed, group, places, [], places, ~keep);
          if (results.has(concealed)) break;
        }
      }
    }
    const method = fish[k-2]!;
    for (const offset of [0,9]) {
      const cross = offset === 0 ? rules.col : rules.row;
      for (const n of digits) {
        if (results.has(method)) break;
        const lines = digits.map(d => positions(offset+d-1,n)).filter(p => p.length >= 2 && p.length <= k);
        for (const group of combinations(lines,k)) {
          const anchors = group.flat();
          const covers = new Set(anchors.map(cross));
          if (covers.size !== k || [...covers].some(c => anchors.filter(i => cross(i) === c).length < 2)) continue;
          add(method, [n], anchors, [], cells.filter(i => covers.has(cross(i)) && !anchors.includes(i)), 1 << n);
          if (results.has(method)) break;
        }
      }
    }
  }

  const sky = rules.skyscraper(possible);
  if (sky) add('skyscraper', [sky.n], sky.bases, sky.roofs, sky.targets, 1 << sky.n);
  const common = (a: number,b: number) => peers[a]!.filter(i => sees(i,b));
  const strong = (g: number,n: Digit) => positions(g,n).length === 2;
  for (const n of digits) {
    if (results.has('kite')) break;
    for (let r = 0; r < 9; r++) {
      if (!strong(r,n)) continue;
      for (let c = 9; c < 18; c++) {
        if (!strong(c,n)) continue;
        const horizontal = positions(r,n), vertical = positions(c,n);
        if (horizontal.some(i => vertical.includes(i))) continue;
        for (const a of horizontal) for (const b of vertical) {
          if (box(a) !== box(b)) continue;
          const x = horizontal.find(i => i !== a)!, y = vertical.find(i => i !== b)!;
          add('kite', [n], [a,b], [x,y], common(x,y).filter(i => i !== a && i !== b), 1 << n);
        }
      }
    }
  }

  const pairs = cells.filter(i => possible[i]!.length === 2);
  for (const pivot of cells) {
    const size = possible[pivot]!.length;
    if (size !== 2 && size !== 3) continue;
    const method = size === 2 ? 'xyWing' : 'xyzWing';
    if (results.has(method)) continue;
    for (const wings of combinations(pairs.filter(i => sees(pivot,i)),2)) {
      const a = wings[0]!, b = wings[1]!;
      const z = masks[a]! & masks[b]!;
      const union = masks[a]! | masks[b]!;
      if (bits[union]!.length !== 3 || masks[pivot] !== (size === 2 ? union ^ z : union)) continue;
      const targets = common(a,b).filter(i => i !== pivot && (size === 2 || sees(i,pivot)));
      add(method, bits[union]!, [pivot], wings, targets, z);
    }
  }

  for (const wings of combinations(pairs,2)) {
    if (results.has('wWing')) break;
    const a = wings[0]!, b = wings[1]!;
    if (masks[a] !== masks[b] || sees(a,b)) continue;
    for (const n of possible[a]!) for (let g = 0; g < 27; g++) {
      if (!strong(g,n)) continue;
      const link = positions(g,n);
      if (link.includes(a) || link.includes(b)) continue;
      const [x,y] = [link[0]!,link[1]!];
      if ((sees(a,x) && sees(b,y)) || (sees(a,y) && sees(b,x))) {
        add('wWing', possible[a]!, wings, link, common(a,b).filter(i => !link.includes(i)), masks[a]! ^ (1 << n));
      }
    }
  }

  // A single digit alternates along each connected component of strong links.
  for (const n of digits) {
    const links = new Map<number,number[]>();
    for (let g = 0; g < 27; g++) {
      if (!strong(g,n)) continue;
      const pair = positions(g,n);
      for (const i of pair) {
        if (!links.has(i)) links.set(i,[]);
        links.get(i)!.push(pair.find(j => j !== i)!);
      }
    }
    const visited = new Set<number>();
    for (const root of links.keys()) {
      if (visited.has(root)) continue;
      const colors: [number[],number[]] = [[root],[]];
      const queue = [root];
      visited.add(root);
      for (const i of queue) for (const j of links.get(i)!) {
        if (visited.has(j)) continue;
        visited.add(j);
        colors[colors[0].includes(i) ? 1 : 0].push(j);
        queue.push(j);
      }
      if (queue.length < 4) continue;
      for (const color of colors) {
        if (color.some(i => color.some(j => sees(i,j)))) add('colorWrap', [n], ...colors, color, 1 << n);
      }
      add('colorTrap', [n], ...colors, cells.filter(i =>
        !queue.includes(i) && colors.every(color => color.some(j => sees(i,j)))), 1 << n);
    }
  }

  // Unique rectangle type 1. A swap must preserve each region, so opposite
  // corners must belong to different regions, even for irregular shapes.
  for (const extra of cells) {
    if (possible[extra]!.length < 3 || results.has('rectangle')) continue;
    for (const x of units[rules.row(extra)]!) for (const y of units[9+rules.col(extra)]!) {
      if (possible[x]!.length !== 2 || masks[x] !== masks[y] || (masks[extra]! & masks[x]!) !== masks[x]) continue;
      const opposite = 9 * rules.row(y) + rules.col(x);
      if (masks[x] !== masks[opposite] || box(extra) === box(opposite) || box(x) === box(y)) continue;
      if (new Set([extra,x,y,opposite].map(box)).size === 2) {
        add('rectangle', possible[x]!, [x,y,opposite], [extra], [extra], masks[x]!);
      }
    }
  }
  return [...results.values()];
}
