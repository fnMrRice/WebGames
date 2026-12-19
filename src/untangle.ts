// Untangle (Planarity): drag vertices of a planar graph until zero edges cross.

namespace Untangle {
  export type Difficulty = PuzzleCore.Difficulty;

  export interface Point {
    readonly x: number; // normalized [0.06, 0.94]
    readonly y: number;
  }

  export interface UntanglePuzzle {
    readonly nodeCount: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly edges: readonly (readonly [number, number])[];
    readonly initial: readonly Point[];
    readonly solution: readonly Point[];
  }

  export interface CrossingInfo {
    readonly totalCrossings: number;
    readonly crossingEdges: readonly boolean[];
    readonly solved: boolean;
  }

  const CONFIG: Record<Difficulty, { nodes: number; minDist: number }> = {
    easy: { nodes: 8, minDist: 0.22 },
    medium: { nodes: 12, minDist: 0.18 },
    hard: { nodes: 16, minDist: 0.15 },
  };

  function cross2(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): number {
    return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  }

  function onSeg(ax: number, ay: number, bx: number, by: number, px: number, py: number): boolean {
    const eps = 1e-9;
    return px >= Math.min(ax, bx) - eps && px <= Math.max(ax, bx) + eps
      && py >= Math.min(ay, by) - eps && py <= Math.max(ay, by) + eps;
  }

  export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
    const d1 = cross2(c.x, c.y, d.x, d.y, a.x, a.y);
    const d2 = cross2(c.x, c.y, d.x, d.y, b.x, b.y);
    const d3 = cross2(a.x, a.y, b.x, b.y, c.x, c.y);
    const d4 = cross2(a.x, a.y, b.x, b.y, d.x, d.y);
    const eps = 1e-9;

    if (((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps))
      && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))) {
      return true;
    }
    if (Math.abs(d1) <= eps && onSeg(c.x, c.y, d.x, d.y, a.x, a.y)) return true;
    if (Math.abs(d2) <= eps && onSeg(c.x, c.y, d.x, d.y, b.x, b.y)) return true;
    if (Math.abs(d3) <= eps && onSeg(a.x, a.y, b.x, b.y, c.x, c.y)) return true;
    if (Math.abs(d4) <= eps && onSeg(a.x, a.y, b.x, b.y, d.x, d.y)) return true;
    return false;
  }

  function pointToSegDist(p: Point, a: Point, b: Point): number {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-12) return Math.hypot(p.x - a.x, p.y - a.y);
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }

  export function evaluate(edges: readonly (readonly [number, number])[], pts: readonly Point[]): CrossingInfo {
    const m = edges.length;
    const crossingEdges = new Array<boolean>(m).fill(false);
    let totalCrossings = 0;

    for (let i = 0; i < m; i++) {
      const [u1, v1] = edges[i]!;
      const p1 = pts[u1]!;
      const q1 = pts[v1]!;
      for (let j = i + 1; j < m; j++) {
        const [u2, v2] = edges[j]!;
        if (u1 === u2 || u1 === v2 || v1 === u2 || v1 === v2) continue;
        const p2 = pts[u2]!;
        const q2 = pts[v2]!;
        if (segmentsIntersect(p1, q1, p2, q2)) {
          totalCrossings++;
          crossingEdges[i] = true;
          crossingEdges[j] = true;
        }
      }
    }

    return { totalCrossings, crossingEdges, solved: totalCrossings === 0 };
  }

  export function generate(difficulty: Difficulty, seed?: string): UntanglePuzzle {
    const actualSeed = seed || PuzzleCore.randomSeed();
    const rng = PuzzleCore.createRng(`untangle:${difficulty}:${actualSeed}`);
    const cfg = CONFIG[difficulty];
    const n = cfg.nodes;

    // Sample well-spaced planar points
    const solution: Point[] = [];
    let minDist = cfg.minDist;
    for (let guard = 0; guard < 5000 && solution.length < n; guard++) {
      if (guard > 0 && guard % 500 === 0) minDist *= 0.9;
      const x = 0.1 + rng() * 0.8;
      const y = 0.1 + rng() * 0.8;
      let ok = true;
      for (const p of solution) {
        if (Math.hypot(p.x - x, p.y - y) < minDist) { ok = false; break; }
      }
      if (ok) solution.push({ x, y });
    }
    while (solution.length < n) {
      const ang = (solution.length / n) * Math.PI * 2;
      solution.push({ x: 0.5 + 0.35 * Math.cos(ang), y: 0.5 + 0.35 * Math.sin(ang) });
    }

    // Candidate edges sorted by length with tiny random jitter
    const cands: { u: number; v: number; score: number }[] = [];
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const d = Math.hypot(solution[i]!.x - solution[j]!.x, solution[i]!.y - solution[j]!.y);
        cands.push({ u: i, v: j, score: d * (0.92 + rng() * 0.16) });
      }
    }
    cands.sort((a, b) => a.score - b.score);

    const edges: [number, number][] = [];
    for (const c of cands) {
      const a = solution[c.u]!;
      const b = solution[c.v]!;
      // Avoid edges passing almost directly over a third vertex
      let nearVertex = false;
      for (let k = 0; k < n; k++) {
        if (k === c.u || k === c.v) continue;
        if (pointToSegDist(solution[k]!, a, b) < 0.03) { nearVertex = true; break; }
      }
      if (nearVertex) continue;

      let crosses = false;
      for (const [eu, ev] of edges) {
        if (eu === c.u || eu === c.v || ev === c.u || ev === c.v) continue;
        if (segmentsIntersect(a, b, solution[eu]!, solution[ev]!)) {
          crosses = true;
          break;
        }
      }
      if (!crosses) edges.push([c.u, c.v]);
    }

    // Trim a few redundant edges while keeping degree >= 3 for visual clarity
    const deg = new Int32Array(n);
    for (const [u, v] of edges) { deg[u]!++; deg[v]!++; }
    const targetDrop = Math.floor(edges.length * 0.12);
    let dropped = 0;
    for (let i = edges.length - 1; i >= 0 && dropped < targetDrop; i--) {
      const [u, v] = edges[i]!;
      if (deg[u]! > 3 && deg[v]! > 3) {
        edges.splice(i, 1);
        deg[u]!--;
        deg[v]!--;
        dropped++;
      }
    }

    // Scramble onto circle perimeter, guaranteeing >0 crossings
    let initial: Point[] = [];
    for (let attempt = 0; attempt < 40; attempt++) {
      const perm = PuzzleCore.shuffle(Array.from({ length: n }, (_, i) => i), rng);
      const pts = new Array<Point>(n);
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
        pts[perm[i]!] = {
          x: 0.5 + 0.39 * Math.cos(ang),
          y: 0.5 + 0.39 * Math.sin(ang),
        };
      }
      initial = pts;
      if (evaluate(edges, initial).totalCrossings >= Math.max(2, Math.floor(n / 2))) break;
    }

    return { nodeCount: n, difficulty, seed: actualSeed, edges, initial, solution };
  }

  export function getHintNode(puzzle: UntanglePuzzle, pts: readonly Point[]): number {
    return analyzeMove(puzzle, pts)?.index ?? -1;
  }

  export function analyzeMove(puzzle: UntanglePuzzle, pts: readonly Point[]) {
    const info = evaluate(puzzle.edges, pts);
    if (info.solved) return null;
    const score = new Int32Array(puzzle.nodeCount);
    for (let i = 0; i < puzzle.edges.length; i++) {
      if (!info.crossingEdges[i]) continue;
      const [u, v] = puzzle.edges[i]!;
      score[u]!++;
      score[v]!++;
    }
    let best: {index:number; before:number; after:number; incident:number} | null = null;
    for (let i = 0; i < puzzle.nodeCount; i++) {
      const target = puzzle.solution[i]!;
      if (Math.hypot(target.x - pts[i]!.x, target.y - pts[i]!.y) < 1e-6) continue;
      const preview = pts.slice();
      preview[i] = target;
      const after = evaluate(puzzle.edges, preview).totalCrossings;
      if (!best || after < best.after || (after === best.after && score[i]! > best.incident)) {
        best = {index:i, before:info.totalCrossings, after, incident:score[i]!};
      }
    }
    return best;
  }
}
