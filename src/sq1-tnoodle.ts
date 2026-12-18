// SQ-1 solver backed by TNoodle's sq12phase (compiled to WASM).
// The base64 module is injected into the cube worker at build time by
// tools/build-bundles.mjs; this file is only referenced from that worker.
declare const SQ1_TNOODLE_WASM_BASE64: string;

namespace Sq1Tnoodle {
  type Move = Twisty.Move;
  type State = Twisty.State;

  // TNoodle numbers the pieces in its own slot order. Map Twisty's solved
  // pieces onto it, then rotate the top/bottom rings so their cut is at the
  // upper-left slice the TNoodle search expects.
  const TN_TOP = [0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7];
  const TN_BOTTOM = [9, 9, 8, 11, 11, 10, 13, 13, 12, 15, 15, 14];
  const TN_OF_PIECE = new Int16Array(24).fill(-1);
  for (let k = 0; k < 12; k++) {
    TN_OF_PIECE[Twisty.SQ1_SOLVED[k]!] = TN_TOP[(k + 6) % 12]!;
    TN_OF_PIECE[Twisty.SQ1_SOLVED[12 + k]!] = TN_BOTTOM[((5 - k) % 12 + 12) % 12]!;
  }

  type Sq1Exports = {
    memory: WebAssembly.Memory;
    sq1_solve: (ul: number, ur: number, dl: number, dr: number, ml: number, maxl: number, optimal: number) => number;
    sq1_result_ptr: () => number;
  };

  let wasm: Sq1Exports | null = null;

  function instance(): Sq1Exports {
    if (wasm) return wasm;
    const clean = SQ1_TNOODLE_WASM_BASE64.replace(/=+$/, '');
    if (clean.length < 4 || clean.length % 4 === 1) throw Error('SQ-1 WASM 数据损坏');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const bytes = new Uint8Array((clean.length * 6) >> 3);
    let count = 0, acc = 0, bits = 0;
    for (let i = 0; i < clean.length; i++) {
      const value = alphabet.indexOf(clean.charAt(i));
      if (value < 0) throw Error('SQ-1 WASM 数据损坏');
      acc = (acc << 6) | value;
      bits += 6;
      while (bits >= 8) {
        bits -= 8;
        bytes[count++] = (acc >>> bits) & 0xff;
      }
      acc &= (1 << bits) - 1;
    }
    const module = new WebAssembly.Module(bytes.subarray(0, count));
    wasm = new WebAssembly.Instance(module, {}).exports as unknown as Sq1Exports;
    return wasm;
  }

  function encode(state: State): [number, number, number, number, number] {
    if (state.length < 25) throw Error('SQ-1 状态长度错误');
    const tn = new Uint8Array(24);
    for (let k = 0; k < 12; k++) {
      const top = TN_OF_PIECE[state[k]!]!;
      const bottom = TN_OF_PIECE[state[12 + k]!]!;
      if (top < 0 || bottom < 0) throw Error('SQ-1 状态包含未知块');
      tn[(k + 6) % 12] = top;
      tn[12 + ((5 - k + 12) % 12)] = bottom;
    }
    const words: number[] = [];
    for (let block = 0; block < 4; block++) {
      let word = 0;
      for (let j = 0; j < 6; j++) word = (word << 4) | (tn[block * 6 + j] ?? 0);
      words.push(word | 0);
    }
    return [words[0]!, words[1]!, words[2]!, words[3]!, state[24]!];
  }

  function parse(text: string): Move[] {
    const moves: Move[] = [];
    for (const token of text.trim().split(/\s+/)) {
      if (!token) continue;
      if (token === '/') {
        moves.push(Twisty.SQ1_SLASH_MOVE);
        continue;
      }
      const match = /^\((-?\d+),(-?\d+)\)$/.exec(token);
      if (!match) throw Error('SQ-1 求解结果格式错误：' + token);
      moves.push(Twisty.sq1UdMove(Number(match[1]), Number(match[2])));
    }
    return moves;
  }

  function solveAligned(input: State): Move[] {
    const api = instance();
    const [ul, ur, dl, dr, ml] = encode(input);
    // Use TNoodle's normal two-phase search. Its strict optimal mode
    // (solution_opt) can spend minutes on hard states without returning.
    const length = api.sq1_solve(ul, ur, dl, dr, ml, 32, 0);
    if (length < 0) throw Error('SQ-1 未找到解法');
    if (length === 0) return [];
    const ptr = api.sq1_result_ptr();
    const bytes = new Uint8Array(api.memory.buffer, ptr, length);
    let text = '';
    for (let i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]!);
    return parse(text);
  }

  function verify(input: State, moves: readonly Move[]): Move[] {
    const end = Twisty.tryMoves(Twisty.SQ1, input, moves);
    if (!end || !Twisty.SQ1.isSolved(end)) throw Error('SQ-1 求解结果未通过自检');
    return moves.slice();
  }

  /**
   * Return a short Square-1 solution for `state` (WCA move metric).
   * TNoodle's sq12phase only accepts states whose slice is already aligned.
   * When the slice is off, try every single U/D rotation that aligns it and
   * keep the shortest complete solution found.
   */
  export function solve(state: State): Move[] {
    const sq1 = Twisty.SQ1;
    if (sq1.isSolved(state)) return [];

    const starts: { prefix: Move[]; state: State }[] = [];
    if (Twisty.sq1CanSlash(state)) {
      starts.push({ prefix: [], state });
    } else {
      const seen = new Set<string>();
      for (let u = 0; u < 12; u++) {
        for (let d = 0; d < 12; d++) {
          if (u === 0 && d === 0) continue;
          const prefix = Twisty.sq1UdMove(u, d);
          const next = Twisty.sq1ApplyMove(state, prefix);
          if (!Twisty.sq1CanSlash(next)) continue;
          const key = next.join(',');
          if (seen.has(key)) continue;
          seen.add(key);
          starts.push({ prefix: [prefix], state: next });
        }
      }
    }
    if (starts.length === 0) throw Error('SQ-1 状态无法对齐切缝');

    let best: Move[] | null = null;
    for (const start of starts) {
      const moves = sq1.simplify([...start.prefix, ...solveAligned(start.state)]);
      if (best === null || moves.length < best.length) best = moves;
      if (best.length === 1) break;
    }
    if (best === null) throw Error('SQ-1 未找到解法');
    return verify(state, best);
  }
}
