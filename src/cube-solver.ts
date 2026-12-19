// The entire solver, including its search tables, belongs to this worker.
declare const CUBE_WASM_BASE64: string;
declare const CUBE_MODELS: Record<string, number[]>;

namespace NxSolver {
  export interface StageInfo {
    readonly phase: string;
    readonly layer?: number;
    readonly formula: string;
    readonly start: number;
    readonly count: number;
  }

  interface Engine extends WebAssembly.Exports {
    memory: WebAssembly.Memory;
    cube_init_333(): void;
    cube_init_sq1(): void;
    cube_prepare(length: number): number;
    cube_solve(stateLength: number, modelLength: number): number;
    cube_result_ptr(): number;
  }

  function loadEngine(): Engine {
    const binary = atob(CUBE_WASM_BASE64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports as Engine;
  }

  function run(engine: Engine, state: Rubik.State, model: number[], header: string) {
    const size = state.length + model.length + header.length;
    const ptr = engine.cube_prepare(size);
    const input = new Int32Array(engine.memory.buffer, ptr, size);
    input.set(state);
    input.set(model, state.length);
    for (let i = 0; i < header.length; i++) input[state.length + model.length + i] = header.charCodeAt(i);

    // Solving may grow WASM memory, invalidating the input view.
    const len = engine.cube_solve(state.length, model.length);
    const result = new Uint8Array(engine.memory.buffer, engine.cube_result_ptr(), len);
    const [origin, solution, ...rows] = new TextDecoder().decode(result).split('\n');
    if (origin === 'error') throw Error(solution);
    if ((origin !== 'solve' && origin !== 'reverse') || solution === undefined) throw Error('Invalid solver response');
    const stages: StageInfo[] = rows.map(row => {
      const [start, count, layer, phase, formula] = row.split('\t');
      return { start: Number(start), count: Number(count), ...(Number(layer) && { layer: Number(layer) }),
        phase: phase!, formula: formula! };
    });
    return { solution, stages, reversed: origin === 'reverse' };
  }

  export function install() {
    let engine: Engine | undefined;
    const cached = new Set<string>();
    self.onmessage = ({ data }) => {
      try {
        if (data.warmup) {
          engine ??= loadEngine();
          if (data.warmup === '333') engine.cube_init_333();
          else if (data.warmup === 'sq1') engine.cube_init_sq1();
          return;
        }
        const state: Rubik.State = data.state;
        const method: Rubik.SolveMethod = data.method ?? 'fast';
        const id: string = data.puzzle ?? 'cube';
        if (!Array.isArray(state) || !state.length || !state.every(v => v === (v | 0))) throw Error('Invalid state');
        if (typeof id !== 'string' || !/^[a-z0-9_]+$/.test(id)) throw Error('Invalid puzzle');
        if (!['fast', 'layer', 'reduction'].includes(method)) throw Error('Unsupported solve method');

        engine ??= loadEngine();
        const history = method === 'fast' && typeof data.history === 'string' ? data.history.trim() : '';
        const model = cached.has(id) || !Object.hasOwn(CUBE_MODELS, id) ? [] : CUBE_MODELS[id]!;
        const answer = run(engine, state, model, id + '\n' + method + '\n' + history);
        if (model.length && !answer.reversed) cached.add(id);
        self.postMessage({ id: data.id, ok: true, ...answer });
      } catch (err) {
        if (err instanceof WebAssembly.RuntimeError) {
          engine = undefined;
          cached.clear();
        }
        if (!data.warmup) self.postMessage({ id: data.id, ok: false, error: String(err) });
      }
    };
  }
}
