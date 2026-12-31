namespace PuzzleGeneration {
  type Difficulty = PuzzleCore.Difficulty;
  type Engine<P> = { generate(difficulty: Difficulty, seed?: string): P };
  const factories = new WeakMap<object, () => object>();

  // Browser bundles retain the pure module factories. Workers can run them
  // without a second copy of the engine or a fetch from a file:// URL.
  export function define<T extends object>(factory: () => T): T {
    const module = factory();
    factories.set(module, factory);
    return module;
  }

  export function run<P, R>(engine: Engine<P>, difficulty: Difficulty, seed: string | undefined,
                            signal: AbortSignal | undefined, apply: (puzzle: P) => R): R | Promise<R> {
    signal?.throwIfAborted();
    const core = factories.get(PuzzleCore);
    const model = factories.get(engine);
    if (!core || !model || typeof Worker === 'undefined') return apply(engine.generate(difficulty, seed));

    const source = [
      '"use strict";',
      'const PuzzleCore = (' + core.toString() + ')();',
      'const model = (' + model.toString() + ')();',
      'self.onmessage = ({data}) => self.postMessage(model.generate(data.difficulty, data.seed));',
    ].join('\n');
    return new Promise<P>((resolve, reject) => {
      const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
      let worker: Worker;
      try { worker = new Worker(url); }
      finally { URL.revokeObjectURL(url); }
      const stop = () => {
        worker.terminate();
        signal?.removeEventListener('abort', cancel);
      };
      const fail = (reason: unknown) => { stop(); reject(reason); };
      const cancel = () => fail(signal?.reason);
      signal?.addEventListener('abort', cancel, { once: true });
      worker.onmessage = event => { stop(); resolve(event.data); };
      worker.onerror = event => fail(new Error(event.message || 'Puzzle generation failed'));
      worker.onmessageerror = () => fail(new Error('Invalid puzzle data'));
      try { worker.postMessage({ difficulty, seed }); }
      catch (error) { fail(error); }
    }).then(puzzle => {
      signal?.throwIfAborted();
      return apply(puzzle);
    });
  }
}
