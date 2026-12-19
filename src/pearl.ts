namespace Pearl {
  export type Difficulty = PuzzleCore.Difficulty;
  export const DIFFICULTIES = PuzzleCore.DIFFICULTIES;

  /** Pearl in cell: 0 = none, 1 = white pearl, 2 = black pearl */
  export type PearlKind = 0 | 1 | 2;

  /** Edge mark between adjacent cell centers: 0 = unknown, 1 = line, 2 = cross */
  export type EdgeMark = 0 | 1 | 2;

  export interface Puzzle {
    readonly width: number;
    readonly height: number;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly pearls: readonly PearlKind[];
    readonly solution: readonly boolean[]; // [hEdges..., vEdges...]
  }

  export interface Hint {
    readonly edge: number;
    readonly action: 'line' | 'remove';
  }

  export interface Status {
    readonly cellError: readonly boolean[];
    readonly lineCount: number;
    readonly targetLines: number;
    readonly errorCount: number;
    readonly singleLoop: boolean;
    readonly solved: boolean;
  }

  export interface SerializedGame {
    readonly v: 1;
    readonly difficulty: Difficulty;
    readonly seed: string;
    readonly edges: readonly EdgeMark[];
    readonly history: readonly { edge: number; prev: EdgeMark; next: EdgeMark }[];
  }

  const SIZES: Record<Difficulty, { w: number; h: number; keepRatio: number }> = {
    easy:   { w: 5, h: 5, keepRatio: 0.52 },
    medium: { w: 6, h: 6, keepRatio: 0.44 },
    hard:   { w: 6, h: 6, keepRatio: 0.26 },
  };

  export function hEdgeCount(w: number, h: number): number {
    return h * (w - 1);
  }

  export function totalEdgeCount(w: number, h: number): number {
    return h * (w - 1) + (h - 1) * w;
  }

  export function hEdgeId(w: number, r: number, c: number): number {
    return r * (w - 1) + c;
  }

  export function vEdgeId(w: number, h: number, r: number, c: number): number {
    return h * (w - 1) + r * w + c;
  }

  export function edgeEndpoints(w: number, h: number, edge: number): [number, number] {
    const hc = hEdgeCount(w, h);
    if (edge < hc) {
      const r = Math.floor(edge / (w - 1));
      const c = edge % (w - 1);
      return [r * w + c, r * w + c + 1];
    }
    const idx = edge - hc;
    const r = Math.floor(idx / w);
    const c = idx % w;
    return [r * w + c, (r + 1) * w + c];
  }

  /** Edge going from (r,c) in direction d: 0=up, 1=down, 2=left, 3=right (-1 if out of bounds) */
  function dirEdge(w: number, h: number, r: number, c: number, d: 0 | 1 | 2 | 3): number {
    if (d === 0) return r > 0 ? vEdgeId(w, h, r - 1, c) : -1;
    if (d === 1) return r + 1 < h ? vEdgeId(w, h, r, c) : -1;
    if (d === 2) return c > 0 ? hEdgeId(w, r, c - 1) : -1;
    return c + 1 < w ? hEdgeId(w, r, c) : -1;
  }

  function cellDirEdges(w: number, h: number, idx: number): [number, number, number, number] {
    const r = Math.floor(idx / w);
    const c = idx % w;
    return [
      dirEdge(w, h, r, c, 0),
      dirEdge(w, h, r, c, 1),
      dirEdge(w, h, r, c, 2),
      dirEdge(w, h, r, c, 3),
    ];
  }

  function isStraightAt(w: number, h: number, idx: number, on: readonly boolean[]): boolean {
    const [u, d, l, r] = cellDirEdges(w, h, idx);
    const ou = u >= 0 && on[u]!;
    const od = d >= 0 && on[d]!;
    const ol = l >= 0 && on[l]!;
    const or = r >= 0 && on[r]!;
    return (ou && od && !ol && !or) || (ol && or && !ou && !od);
  }

  function isTurnAt(w: number, h: number, idx: number, on: readonly boolean[]): boolean {
    const [u, d, l, r] = cellDirEdges(w, h, idx);
    const vCnt = (u >= 0 && on[u]! ? 1 : 0) + (d >= 0 && on[d]! ? 1 : 0);
    const hCnt = (l >= 0 && on[l]! ? 1 : 0) + (r >= 0 && on[r]! ? 1 : 0);
    return vCnt === 1 && hCnt === 1;
  }

  function checkPearlSatisfied(w: number, h: number, idx: number, kind: PearlKind, on: readonly boolean[]): boolean {
    if (kind === 0) return true;
    const r = Math.floor(idx / w);
    const c = idx % w;
    const [u, d, l, ri] = cellDirEdges(w, h, idx);

    if (kind === 1) {
      // White pearl: straight through, at least one neighbor along the loop turns
      if (!isStraightAt(w, h, idx, on)) return false;
      if (u >= 0 && on[u]! && d >= 0 && on[d]!) {
        return isTurnAt(w, h, (r - 1) * w + c, on) || isTurnAt(w, h, (r + 1) * w + c, on);
      }
      if (l >= 0 && on[l]! && ri >= 0 && on[ri]!) {
        return isTurnAt(w, h, r * w + (c - 1), on) || isTurnAt(w, h, r * w + (c + 1), on);
      }
      return false;
    }

    // Black pearl: turn at pearl, both legs straight for at least 2 steps
    if (!isTurnAt(w, h, idx, on)) return false;
    const dirs: readonly [number, number, 0 | 1 | 2 | 3][] = [
      [-1, 0, 0], [1, 0, 1], [0, -1, 2], [0, 1, 3],
    ];
    for (const [dr, dc, dir] of dirs) {
      const e1 = dirEdge(w, h, r, c, dir);
      if (e1 < 0 || !on[e1]) continue;
      const e2 = dirEdge(w, h, r + dr, c + dc, dir);
      if (e2 < 0 || !on[e2]) return false;
    }
    return true;
  }

  export function isSingleClosedLoop(w: number, h: number, on: readonly boolean[]): boolean {
    const n = w * h;
    const edgeCount = totalEdgeCount(w, h);
    const deg = new Int8Array(n);
    const adj: number[][] = Array.from({ length: n }, () => []);
    let totalOn = 0;
    let start = -1;

    for (let e = 0; e < edgeCount; e++) {
      if (!on[e]) continue;
      totalOn++;
      const [a, b] = edgeEndpoints(w, h, e);
      deg[a] = deg[a]! + 1;
      deg[b] = deg[b]! + 1;
      adj[a]!.push(b);
      adj[b]!.push(a);
      if (start < 0) start = a;
    }

    if (totalOn < 4) return false;
    let active = 0;
    for (let i = 0; i < n; i++) {
      if (deg[i] !== 0 && deg[i] !== 2) return false;
      if (deg[i] === 2) active++;
    }

    const vis = new Uint8Array(n);
    const stack = [start];
    vis[start] = 1;
    let cnt = 0;
    while (stack.length > 0) {
      const cur = stack.pop()!;
      cnt++;
      for (const nb of adj[cur]!) {
        if (!vis[nb]) {
          vis[nb] = 1;
          stack.push(nb);
        }
      }
    }
    return cnt === active;
  }

  export function countSolutions(
    w: number,
    h: number,
    pearls: readonly PearlKind[],
    limit = 2,
    nodeLimit = 22000,
    assumption?: { index: number; on: boolean }, // index is an edge, on = in the loop
  ): { count: number; solution: boolean[] | null; truncated: boolean } {
    const n = w * h;
    const edgeCount = totalEdgeCount(w, h);
    const endpoints: [number, number][] = Array.from({ length: edgeCount }, (_, e) => edgeEndpoints(w, h, e));
    const cellEdges: number[][] = Array.from({ length: n }, () => []);
    for (let e = 0; e < edgeCount; e++) {
      const [a, b] = endpoints[e]!;
      cellEdges[a]!.push(e);
      cellEdges[b]!.push(e);
    }

    const pearlIds: number[] = [];
    for (let i = 0; i < n; i++) if (pearls[i]! > 0) pearlIds.push(i);

    const state = new Int8Array(edgeCount); // 0 unk, 1 on, -1 off
    const trail: number[] = [];
    let solutions = 0;
    let firstSol: boolean[] | null = null;
    let nodes = 0;

    function assign(e: number, val: 1 | -1): boolean {
      const cur = state[e]!;
      if (cur === val) return true;
      if (cur !== 0) return false;
      trail.push(e);
      state[e] = val;
      return true;
    }

    function undo(mark: number) {
      while (trail.length > mark) state[trail.pop()!] = 0;
    }

    function checkLoops(): 'ok' | 'complete' | 'bad' {
      let totalOn = 0;
      for (let e = 0; e < edgeCount; e++) if (state[e] === 1) totalOn++;
      if (totalOn === 0) return 'ok';

      const vis = new Uint8Array(n);
      let loopCount = 0;
      let loopOn = 0;
      for (let i = 0; i < n; i++) {
        if (vis[i]) continue;
        let deg = 0;
        for (const e of cellEdges[i]!) if (state[e] === 1) deg++;
        if (deg === 0) continue;

        const q = [i];
        vis[i] = 1;
        let allDeg2 = true;
        let degSum = 0;
        for (let qi = 0; qi < q.length; qi++) {
          const cur = q[qi]!;
          let d = 0;
          for (const e of cellEdges[cur]!) {
            if (state[e] !== 1) continue;
            d++;
            const [a, b] = endpoints[e]!;
            const next = a === cur ? b : a;
            if (!vis[next]) {
              vis[next] = 1;
              q.push(next);
            }
          }
          degSum += d;
          if (d !== 2) allDeg2 = false;
        }
        if (allDeg2) {
          loopCount++;
          loopOn += degSum / 2;
        }
      }

      if (loopCount === 0) return 'ok';
      if (loopCount > 1 || loopOn < totalOn) return 'bad';

      // Single closed loop covering all ON edges: verify all pearls are satisfied
      const onMask = Array.from(state, v => v === 1);
      for (const pid of pearlIds) {
        if (!checkPearlSatisfied(w, h, pid, pearls[pid]!, onMask)) return 'bad';
      }
      return 'complete';
    }

    function propagate(): 'ok' | 'complete' | 'bad' {
      let prevLen = -1;
      while (trail.length !== prevLen) {
        prevLen = trail.length;

        // 1. Vertex degree constraints
        for (let i = 0; i < n; i++) {
          const es = cellEdges[i]!;
          let on = 0;
          let unk = 0;
          let lastUnk = -1;
          for (let j = 0; j < es.length; j++) {
            const e = es[j]!;
            if (state[e] === 1) on++;
            else if (state[e] === 0) { unk++; lastUnk = e; }
          }
          if (on > 2) return 'bad';
          if (pearls[i]! > 0 && on + unk < 2) return 'bad';
          if (on === 1 && unk === 0) return 'bad';
          if (on === 2 && unk > 0) {
            for (const e of es) if (state[e] === 0 && !assign(e, -1)) return 'bad';
          } else if (on === 1 && unk === 1) {
            if (!assign(lastUnk, 1)) return 'bad';
          } else if (on === 0 && unk === 1) {
            if (pearls[i]! > 0) return 'bad';
            if (!assign(lastUnk, -1)) return 'bad';
          } else if (pearls[i]! > 0 && on + unk === 2 && unk > 0) {
            for (const e of es) if (state[e] === 0 && !assign(e, 1)) return 'bad';
          }
        }

        // 2. Pearl local constraints
        for (const pid of pearlIds) {
          const r = Math.floor(pid / w);
          const c = pid % w;
          const [u, d, l, ri] = cellDirEdges(w, h, pid);
          const kind = pearls[pid]!;

          if (kind === 1) {
            // White pearl: must be vertical (u & d) OR horizontal (l & ri)
            const vPossible = u >= 0 && d >= 0 && state[u] !== -1 && state[d] !== -1;
            const hPossible = l >= 0 && ri >= 0 && state[l] !== -1 && state[ri] !== -1;
            if (!vPossible && !hPossible) return 'bad';
            if (vPossible && !hPossible) {
              if (!assign(u, 1) || !assign(d, 1)) return 'bad';
              if (l >= 0 && !assign(l, -1)) return 'bad';
              if (ri >= 0 && !assign(ri, -1)) return 'bad';
            } else if (hPossible && !vPossible) {
              if (!assign(l, 1) || !assign(ri, 1)) return 'bad';
              if (u >= 0 && !assign(u, -1)) return 'bad';
              if (d >= 0 && !assign(d, -1)) return 'bad';
            } else {
              if ((u >= 0 && state[u] === 1) || (d >= 0 && state[d] === 1)) {
                if (!assign(u, 1) || !assign(d, 1)) return 'bad';
                if (l >= 0 && !assign(l, -1)) return 'bad';
                if (ri >= 0 && !assign(ri, -1)) return 'bad';
              } else if ((l >= 0 && state[l] === 1) || (ri >= 0 && state[ri] === 1)) {
                if (!assign(l, 1) || !assign(ri, 1)) return 'bad';
                if (u >= 0 && !assign(u, -1)) return 'bad';
                if (d >= 0 && !assign(d, -1)) return 'bad';
              }
            }
            // If straight edges are both ON, forbid both next straight extensions simultaneously
            if (u >= 0 && d >= 0 && state[u] === 1 && state[d] === 1) {
              const u2 = dirEdge(w, h, r - 1, c, 0);
              const d2 = dirEdge(w, h, r + 1, c, 1);
              if (u2 >= 0 && d2 >= 0 && state[u2] === 1 && state[d2] === 1) return 'bad';
              if (u2 >= 0 && d2 >= 0 && state[u2] === 1 && state[d2] === 0) { if (!assign(d2, -1)) return 'bad'; }
              if (u2 >= 0 && d2 >= 0 && state[d2] === 1 && state[u2] === 0) { if (!assign(u2, -1)) return 'bad'; }
            }
            if (l >= 0 && ri >= 0 && state[l] === 1 && state[ri] === 1) {
              const l2 = dirEdge(w, h, r, c - 1, 2);
              const r2 = dirEdge(w, h, r, c + 1, 3);
              if (l2 >= 0 && r2 >= 0 && state[l2] === 1 && state[r2] === 1) return 'bad';
              if (l2 >= 0 && r2 >= 0 && state[l2] === 1 && state[r2] === 0) { if (!assign(r2, -1)) return 'bad'; }
              if (l2 >= 0 && r2 >= 0 && state[r2] === 1 && state[l2] === 0) { if (!assign(l2, -1)) return 'bad'; }
            }
          } else if (kind === 2) {
            // Black pearl: each arm must have length >= 2, and exactly 1 vertical + 1 horizontal arm
            const armPairs: readonly [number, number][] = [
              [u, u >= 0 ? dirEdge(w, h, r - 1, c, 0) : -1],
              [d, d >= 0 ? dirEdge(w, h, r + 1, c, 1) : -1],
              [l, l >= 0 ? dirEdge(w, h, r, c - 1, 2) : -1],
              [ri, ri >= 0 ? dirEdge(w, h, r, c + 1, 3) : -1],
            ];
            for (const [e1, e2] of armPairs) {
              if (e1 < 0) continue;
              if (e2 < 0 || state[e2] === -1) {
                if (!assign(e1, -1)) return 'bad';
              } else if (state[e1] === 1) {
                if (!assign(e2, 1)) return 'bad';
              }
            }
            // Exactly 1 of (u, d) and 1 of (l, ri)
            const uOk = u >= 0 && state[u] !== -1;
            const dOk = d >= 0 && state[d] !== -1;
            const lOk = l >= 0 && state[l] !== -1;
            const rOk = ri >= 0 && state[ri] !== -1;
            if ((!uOk && !dOk) || (!lOk && !rOk)) return 'bad';
            if (uOk && !dOk && !assign(u, 1)) return 'bad';
            if (dOk && !uOk && !assign(d, 1)) return 'bad';
            if (lOk && !rOk && !assign(l, 1)) return 'bad';
            if (rOk && !lOk && !assign(ri, 1)) return 'bad';
            if (u >= 0 && state[u] === 1 && d >= 0 && !assign(d, -1)) return 'bad';
            if (d >= 0 && state[d] === 1 && u >= 0 && !assign(u, -1)) return 'bad';
            if (l >= 0 && state[l] === 1 && ri >= 0 && !assign(ri, -1)) return 'bad';
            if (ri >= 0 && state[ri] === 1 && l >= 0 && !assign(l, -1)) return 'bad';
          }
        }
      }
      return checkLoops();
    }

    function search() {
      if (solutions >= limit || nodes >= nodeLimit) return;
      nodes++;
      const mark = trail.length;
      const status = propagate();
      if (status === 'bad') {
        undo(mark);
        return;
      }
      if (status === 'complete') {
        solutions++;
        if (!firstSol) firstSol = Array.from(state, v => v === 1);
        undo(mark);
        return;
      }

      // Pick unknown edge adjacent to a pearl or degree-1 active vertex
      let pick = -1;
      for (const pid of pearlIds) {
        for (const e of cellEdges[pid]!) {
          if (state[e] === 0) { pick = e; break; }
        }
        if (pick >= 0) break;
      }
      if (pick < 0) {
        for (let i = 0; i < n; i++) {
          let on = 0;
          let unk = -1;
          for (const e of cellEdges[i]!) {
            if (state[e] === 1) on++;
            else if (state[e] === 0 && unk < 0) unk = e;
          }
          if (on === 1 && unk >= 0) { pick = unk; break; }
        }
      }
      if (pick < 0) {
        for (let e = 0; e < edgeCount; e++) if (state[e] === 0) { pick = e; break; }
      }
      if (pick < 0) {
        undo(mark);
        return;
      }

      const m1 = trail.length;
      if (assign(pick, 1)) search();
      undo(m1);

      if (solutions < limit && nodes < nodeLimit) {
        const m2 = trail.length;
        if (assign(pick, -1)) search();
        undo(m2);
      }

      undo(mark);
    }

    if (assumption) {
      if (state[assumption.index] === undefined) throw new RangeError('Invalid pearl edge');
      state[assumption.index] = assumption.on ? 1 : -1;
    }
    search();
    return { count: solutions, solution: firstSol, truncated: nodes >= nodeLimit && solutions < limit };
  }

  function isSimplyConnectedDual(dw: number, dh: number, inside: readonly boolean[]): boolean {
    const n = dw * dh;
    let inCount = 0;
    let startIn = -1;
    for (let i = 0; i < n; i++) {
      if (inside[i]) { inCount++; if (startIn < 0) startIn = i; }
    }
    if (inCount < 2) return false;

    const visIn = new Uint8Array(n);
    const qIn = [startIn];
    visIn[startIn] = 1;
    for (let qi = 0; qi < qIn.length; qi++) {
      const cur = qIn[qi]!;
      const r = Math.floor(cur / dw);
      const c = cur % dw;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < dh && nc >= 0 && nc < dw) {
          const ni = nr * dw + nc;
          if (inside[ni] && !visIn[ni]) { visIn[ni] = 1; qIn.push(ni); }
        }
      }
    }
    if (qIn.length !== inCount) return false;

    const pw = dw + 2;
    const ph = dh + 2;
    const visOut = new Uint8Array(pw * ph);
    const qOut = [0];
    visOut[0] = 1;
    for (let qi = 0; qi < qOut.length; qi++) {
      const cur = qOut[qi]!;
      const r = Math.floor(cur / pw);
      const c = cur % pw;
      for (const [dr, dc] of PuzzleCore.DIRS4) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < ph && nc >= 0 && nc < pw) {
          const pi = nr * pw + nc;
          if (visOut[pi]) continue;
          const isIn = nr >= 1 && nr <= dh && nc >= 1 && nc <= dw && inside[(nr - 1) * dw + (nc - 1)];
          if (!isIn) { visOut[pi] = 1; qOut.push(pi); }
        }
      }
    }
    if (qOut.length !== pw * ph - inCount) return false;

    for (let r = 0; r < dh - 1; r++) {
      for (let c = 0; c < dw - 1; c++) {
        const a = inside[r * dw + c]!;
        const b = inside[r * dw + c + 1]!;
        const d = inside[(r + 1) * dw + c]!;
        const e = inside[(r + 1) * dw + c + 1]!;
        if ((a && e && !b && !d) || (!a && !e && b && d)) return false;
      }
    }
    return true;
  }

  function buildCandidate(w: number, h: number, keepRatio: number, rng: () => number): { pearls: PearlKind[]; solution: boolean[] } | null {
    const dw = w - 1;
    const dh = h - 1;
    const inside = new Array<boolean>(dw * dh).fill(false);
    inside[Math.floor(dh / 2) * dw + Math.floor(dw / 2)] = true;

    const target = Math.floor(dw * dh * (0.42 + rng() * 0.22));
    let count = 1;
    for (let step = 0; step < dw * dh * 4 && count < target; step++) {
      const cands1: number[] = [];
      const candsMore: number[] = [];
      for (let r = 0; r < dh; r++) {
        for (let c = 0; c < dw; c++) {
          const idx = r * dw + c;
          if (inside[idx]) continue;
          let adj = 0;
          for (const [dr, dc] of PuzzleCore.DIRS4) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < dh && nc >= 0 && nc < dw && inside[nr * dw + nc]) adj++;
          }
          if (adj === 1) cands1.push(idx);
          else if (adj > 1) candsMore.push(idx);
        }
      }
      if (cands1.length === 0 && candsMore.length === 0) break;
      PuzzleCore.shuffle(cands1, rng);
      PuzzleCore.shuffle(candsMore, rng);
      // Prefer branching/winding shapes (adj === 1) so pearls span the interior
      const cands = rng() < 0.78 ? [...cands1, ...candsMore] : [...candsMore, ...cands1];
      let added = false;
      for (const idx of cands) {
        inside[idx] = true;
        if (isSimplyConnectedDual(dw, dh, inside)) {
          count++;
          added = true;
          break;
        }
        inside[idx] = false;
      }
      if (!added) break;
    }

    // Boundary of dual region is a single closed loop on W x H cells!
    const solution = new Array<boolean>(totalEdgeCount(w, h)).fill(false);
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w - 1; c++) {
        const above = r > 0 ? inside[(r - 1) * dw + c]! : false;
        const below = r < dh ? inside[r * dw + c]! : false;
        if (above !== below) solution[hEdgeId(w, r, c)] = true;
      }
    }
    for (let r = 0; r < h - 1; r++) {
      for (let c = 0; c < w; c++) {
        const left = c > 0 ? inside[r * dw + (c - 1)]! : false;
        const right = c < dw ? inside[r * dw + c]! : false;
        if (left !== right) solution[vEdgeId(w, h, r, c)] = true;
      }
    }

    if (!isSingleClosedLoop(w, h, solution)) return null;

    // Collect all valid pearls on this loop
    const pearls = new Array<PearlKind>(w * h).fill(0);
    const pearlIds: number[] = [];
    for (let i = 0; i < w * h; i++) {
      if (checkPearlSatisfied(w, h, i, 2, solution)) {
        pearls[i] = 2;
        pearlIds.push(i);
      } else if (checkPearlSatisfied(w, h, i, 1, solution)) {
        pearls[i] = 1;
        pearlIds.push(i);
      }
    }
    if (pearlIds.length < 4) return null;

    const full = countSolutions(w, h, pearls, 2, 16000);
    if (full.count !== 1 || full.truncated) return null;

    // Prune redundant pearls while preserving strict uniqueness
    PuzzleCore.shuffle(pearlIds, rng);
    const minKeep = Math.max(4, Math.floor(pearlIds.length * keepRatio));
    let kept = pearlIds.length;
    for (const pid of pearlIds) {
      if (kept <= minKeep) break;
      const saved = pearls[pid]!;
      pearls[pid] = 0;
      const res = countSolutions(w, h, pearls, 2, 10000);
      if (res.count === 1 && !res.truncated) {
        kept--;
      } else {
        pearls[pid] = saved;
      }
    }

    return { pearls, solution };
  }

  export function generate(difficulty: Difficulty, rawSeed?: string): Puzzle {
    const seed = PuzzleCore.normalizeSeed(rawSeed);
    const cfg = SIZES[difficulty];
    const rng = PuzzleCore.createRng(`pearl:${difficulty}:${seed}`);

    for (let attempt = 0; attempt < 120; attempt++) {
      const built = buildCandidate(cfg.w, cfg.h, cfg.keepRatio, rng);
      if (built) {
        return { width: cfg.w, height: cfg.h, difficulty, seed, pearls: built.pearls, solution: built.solution };
      }
    }

    // Fallback: full perimeter rectangle loop with corner black pearls & adjacent white pearls
    const w = cfg.w;
    const h = cfg.h;
    const solution = new Array<boolean>(totalEdgeCount(w, h)).fill(false);
    for (let c = 0; c < w - 1; c++) {
      solution[hEdgeId(w, 0, c)] = true;
      solution[hEdgeId(w, h - 1, c)] = true;
    }
    for (let r = 0; r < h - 1; r++) {
      solution[vEdgeId(w, h, r, 0)] = true;
      solution[vEdgeId(w, h, r, w - 1)] = true;
    }
    const pearls = new Array<PearlKind>(w * h).fill(0);
    for (let i = 0; i < w * h; i++) {
      if (checkPearlSatisfied(w, h, i, 2, solution)) pearls[i] = 2;
      else if (checkPearlSatisfied(w, h, i, 1, solution)) pearls[i] = 1;
    }
    return { width: w, height: h, difficulty, seed, pearls, solution };
  }

  export function evaluate(puzzle: Puzzle, edges: readonly EdgeMark[]): Status {
    const { width: w, height: h, pearls, solution } = puzzle;
    const n = w * h;
    const edgeCount = totalEdgeCount(w, h);
    const onMask = Array.from({ length: edgeCount }, (_, e) => edges[e] === 1);
    const cellError = new Array<boolean>(n).fill(false);

    let lineCount = 0;
    let targetLines = 0;
    for (let e = 0; e < edgeCount; e++) {
      if (edges[e] === 1) lineCount++;
      if (solution[e]) targetLines++;
    }

    const deg = new Int8Array(n);
    for (let e = 0; e < edgeCount; e++) {
      if (!onMask[e]) continue;
      const [a, b] = edgeEndpoints(w, h, e);
      deg[a] = deg[a]! + 1;
      deg[b] = deg[b]! + 1;
    }

    let errorCount = 0;
    let pearlsOk = true;
    for (let i = 0; i < n; i++) {
      if (deg[i]! > 2) {
        cellError[i] = true;
        errorCount++;
      }
      if (pearls[i]! > 0) {
        const sat = checkPearlSatisfied(w, h, i, pearls[i]!, onMask);
        if (!sat) {
          pearlsOk = false;
          if (deg[i] === 2) {
            cellError[i] = true;
            errorCount++;
          }
        }
      }
    }

    const singleLoop = errorCount === 0 && isSingleClosedLoop(w, h, onMask);
    const solved = singleLoop && pearlsOk;
    return { cellError, lineCount, targetLines, errorCount, singleLoop, solved };
  }

  export class Game {
    readonly puzzle: Puzzle;
    readonly edges: EdgeMark[];
    private readonly history: { edge: number; prev: EdgeMark; next: EdgeMark }[] = [];
    started = false;
    won = false;

    constructor(difficulty: Difficulty = 'easy', seed?: string, existing?: Puzzle) {
      this.puzzle = existing ?? generate(difficulty, seed);
      this.edges = new Array<EdgeMark>(totalEdgeCount(this.puzzle.width, this.puzzle.height)).fill(0);
    }

    get status(): Status {
      return evaluate(this.puzzle, this.edges);
    }

    get canUndo(): boolean {
      return this.history.length > 0;
    }

    edgeBetween(a: number, b: number): number {
      const w = this.puzzle.width;
      const h = this.puzzle.height;
      const ra = Math.floor(a / w);
      const ca = a % w;
      const rb = Math.floor(b / w);
      const cb = b % w;
      if (ra === rb && Math.abs(ca - cb) === 1) return hEdgeId(w, ra, Math.min(ca, cb));
      if (ca === cb && Math.abs(ra - rb) === 1) return vEdgeId(w, h, Math.min(ra, rb), ca);
      return -1;
    }

    setEdge(edge: number, next: EdgeMark): boolean {
      if (edge < 0 || edge >= this.edges.length) return false;
      const prev = this.edges[edge]!;
      if (prev === next) return false;
      this.edges[edge] = next;
      this.history.push({ edge, prev, next });
      this.started = true;
      this.won = this.status.solved;
      return true;
    }

    toggleLine(edge: number): boolean {
      if (edge < 0 || edge >= this.edges.length) return false;
      return this.setEdge(edge, this.edges[edge] === 1 ? 0 : 1);
    }

    toggleCross(edge: number): boolean {
      if (edge < 0 || edge >= this.edges.length) return false;
      return this.setEdge(edge, this.edges[edge] === 2 ? 0 : 2);
    }

    undo(): boolean {
      const step = this.history.pop();
      if (!step) return false;
      this.edges[step.edge] = step.prev;
      this.won = this.status.solved;
      return true;
    }

    reset() {
      this.edges.fill(0);
      this.history.length = 0;
      this.started = false;
      this.won = false;
    }

    hint(): Hint | null {
      if (this.won) return null;
      const sol = this.puzzle.solution;
      for (let e = 0; e < this.edges.length; e++) {
        if (this.edges[e] === 1 && !sol[e]) return { edge: e, action: 'remove' };
      }
      for (let e = 0; e < this.edges.length; e++) {
        if (sol[e] && this.edges[e] !== 1) return { edge: e, action: 'line' };
      }
      return null;
    }

    toJSON(): SerializedGame {
      return {
        v: 1,
        difficulty: this.puzzle.difficulty,
        seed: this.puzzle.seed,
        edges: this.edges.slice(),
        history: this.history.slice(-250),
      };
    }

    static restore(raw: unknown): Game | null {
      if (!raw || typeof raw !== 'object') return null;
      const obj = raw as Record<string, unknown>;
      if (obj.v !== 1) return null;
      const diff = obj.difficulty;
      if (diff !== 'easy' && diff !== 'medium' && diff !== 'hard') return null;
      if (typeof obj.seed !== 'string' || !obj.seed.trim()) return null;
      if (!Array.isArray(obj.edges)) return null;

      const game = new Game(diff, obj.seed);
      if (obj.edges.length !== game.edges.length) return null;
      for (let i = 0; i < obj.edges.length; i++) {
        const m = obj.edges[i];
        if (m !== 0 && m !== 1 && m !== 2) return null;
        game.edges[i] = m;
      }
      if (Array.isArray(obj.history)) {
        for (const item of obj.history) {
          if (!item || typeof item !== 'object') continue;
          const h = item as Record<string, unknown>;
          if (typeof h.edge === 'number' && h.edge >= 0 && h.edge < game.edges.length &&
              (h.prev === 0 || h.prev === 1 || h.prev === 2) &&
              (h.next === 0 || h.next === 1 || h.next === 2)) {
            game.history.push({ edge: h.edge, prev: h.prev, next: h.next });
          }
        }
      }
      game.started = game.edges.some(m => m !== 0) || game.history.length > 0;
      game.won = game.status.solved;
      return game;
    }
  }
}
