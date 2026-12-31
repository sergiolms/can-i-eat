import referencesData from './references.json';
import { env, pipeline } from '@huggingface/transformers';
import { MODEL, REVISION, EXAMPLES, selectRecipe, similarities, type Interpretation, type WorkerInput, type WorkerOutput } from './protocol';

const send = (message: WorkerOutput) => self.postMessage(message);
self.onmessage = async (event: MessageEvent<WorkerInput>) => {
  const { lines, runtimeBase } = event.data;
  try {
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    const wasm = env.backends.onnx.wasm;
    if (wasm) { wasm.wasmPaths = { mjs: runtimeBase + 'ort-wasm-simd-threaded.asyncify.mjs', wasm: runtimeBase + 'ort-wasm-simd-threaded.asyncify.wasm' }; wasm.numThreads = 1; }
    const progress = new Map<string, { loaded: number; total: number }>();
    let last = 0;
    const embed = await pipeline('feature-extraction', MODEL, {
      revision: REVISION, dtype: 'q8', device: 'wasm',
      progress_callback: info => {
        if (info.status !== 'progress') return;
        progress.set(info.file, { loaded: info.loaded, total: info.total });
        if (Date.now() - last < 500) return;
        last = Date.now();
        const loaded = [...progress.values()].reduce((sum, p) => sum + p.loaded, 0);
        send({ type: 'progress', message: 'Preparando IA local · ' + Math.round(loaded / 1024 / 1024) + ' MB' });
      },
    });
    try {
      if (referencesData.model !== MODEL || referencesData.revision !== REVISION ||
          referencesData.names.length !== EXAMPLES.length || referencesData.names.some((name,i) => name !== EXAMPLES[i].name))
        throw Error('Referencias incompatibles');
      const references = referencesData.vectors.map(v => {
        const norm = Math.hypot(...v);
        return v.map(x => x / norm);
      });
      const ingredients: Interpretation = [];
      // Process a single dish at a time: dynamic quantization changes with
      // batches, and fixed-size inputs prevent memory spikes on phones.
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].slice(0,220);
        send({ type: 'progress', message: 'Interpretando platos · ' + (i + 1) + ' de ' + lines.length });
        const vector = (await embed(line, { pooling: 'mean', normalize: true })).tolist()[0] as number[];
        ingredients.push(selectRecipe(similarities(vector, references), line));
      }
      send({ type: 'result', ingredients, analyzed: lines.length });
    } finally { await embed.dispose(); }
  } catch {
    send({ type: 'error' });
  }
};
