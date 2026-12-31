declare function cubeWorkerMain(): void;

namespace Rubik {
  export type Turn = Move | Twisty.Move;
  interface Position {
    state: State;
    n: number;
    puzzle: Twisty.PuzzleAdapter | undefined;
  }
  interface SolverReply {
    id: number;
    ok: boolean;
    solution?: string;
    stages?: NxSolver.StageInfo[];
    reversed?: boolean;
    error?: string;
  }

  function yieldReplay() {
    // Post a task, not a microtask, so input and cancellation can run.
    return new Promise<void>(resolve => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => {
        port1.close();
        port2.close();
        resolve();
      };
      port2.postMessage(null);
    });
  }

  export async function verifySolution({ state, n, puzzle }: Position, solution: string,
    current: () => boolean = () => true) {
    const parsed = puzzle ? puzzle.parse(solution, 100000) : Rubik.parse(solution, n, 100000);
    if (!parsed.ok) return;
    const batchSize = 512;
    let end = state;
    for (let i = 0; i < parsed.moves.length; i += batchSize) {
      if (i) await yieldReplay();
      if (!current()) return;
      const batch = parsed.moves.slice(i, i + batchSize);
      const next = puzzle ? Twisty.tryMoves(puzzle, end, batch as Twisty.Move[])
        : Rubik.applyMoves(end, batch as Move[]);
      if (!next) return;
      end = next;
    }
    if (puzzle ? puzzle.isSolved(end) : Rubik.isSolved(end)) return { moves: parsed.moves, end };
    return;
  }

  export function createSolverClient() {
    let worker: Worker | undefined, request = 0;
    let pending: ((reply?: SolverReply) => void) | undefined;

    function settle(reply?: SolverReply) {
      const resolve = pending;
      pending = undefined;
      resolve?.(reply);
    }
    function dispose() {
      worker?.terminate();
      worker = undefined;
    }
    function cancel() {
      ++request;
      // A synchronous WASM search cannot receive a cancel message. Once
      // replay begins the worker is idle and its search tables can be reused.
      if (pending) {
        dispose();
        settle();
      }
    }
    async function load(id: number) {
      if (!worker) await loadScript('dist/games/cube-worker.js');
      if (request !== id || worker) return worker;
      const url = URL.createObjectURL(new Blob(['(', cubeWorkerMain.toString(), ')();'],
        { type: 'text/javascript' }));
      try { worker = new Worker(url); }
      finally { URL.revokeObjectURL(url); }
      const instance = worker;
      instance.onmessage = ({ data }: MessageEvent<SolverReply>) => {
        if (worker === instance && data.id === request) settle(data);
      };
      function failed(error: string) {
        if (worker !== instance) return;
        dispose();
        settle({ id: request, ok: false, error });
      }
      instance.onerror = e => failed(e.message);
      instance.onmessageerror = () => failed('');
      return instance;
    }
    function warm(warmup: '333' | 'sq1' | 'engine') {
      const id = request;
      void load(id).then(w => {
        if (id === request && w === worker && !pending) w?.postMessage({ warmup });
      }).catch(() => {}); // Speculative loading can be retried on click.
    }
    async function solve(position: Position, method: SolveMethod, history: string) {
      cancel();
      const id = request;
      const current = () => id === request;
      try {
        const w = await load(id);
        if (!w || !current()) return;
        for (;;) {
          const reply = await new Promise<SolverReply | undefined>(resolve => {
            pending = resolve;
            w.postMessage({ id, state: position.state, method, puzzle: position.puzzle?.id, history });
          });
          if (!reply || !current()) return;
          const verified = reply.ok && typeof reply.solution === 'string'
            ? await verifySolution(position, reply.solution, current) : undefined;
          if (!current()) return;
          if (verified) return { ...verified, reversed: reply.reversed === true,
            stages: Array.isArray(reply.stages) ? reply.stages : [] };
          // Retry a stale reverse shortcut only once, from the position alone.
          if (!reply.reversed || !history || w !== worker) throw Error(reply.error);
          history = '';
        }
      } catch (err) {
        if (current()) {
          cancel();
          throw err;
        }
        return;
      }
    }
    return { warm, solve, cancel, get ready() { return !!worker; } };
  }
}
