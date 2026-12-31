import { orderOcrLines, needsFallback, type OcrLine } from './layout';
import { prepareImage } from './prepare-image';

type Result = {
  image: { width: number; height: number };
  items: OcrLine[];
  metrics: { detectedBoxes: number };
};
const abortError = () => new DOMException('Cancelado', 'AbortError');

// Adapter for the published PaddleOCR.js 0.4.2 worker transport. The SDK's
// high-level JS entry eagerly imports a second OpenCV runtime on the UI thread.
// Use its pinned, self-contained worker directly to avoid that duplicate load.
export class PaddleReader {
  private worker?: Worker;
  private requestId = 0;
  private initialized = false;
  constructor(private signal: AbortSignal) {}
  close() {
    this.worker?.terminate();
    this.worker = undefined;
    this.initialized = false;
  }

  private request<T>(
    type: string,
    payload: unknown,
    timeout: number,
    transfer: Transferable[] = []
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const worker = this.worker;
      if (!worker || this.signal.aborted) {
        reject(abortError());
        return;
      }
      const requestId = ++this.requestId;
      const cleanup = () => {
        clearTimeout(timer);
        this.signal.removeEventListener('abort', cancel);
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        worker.removeEventListener('messageerror', onError);
      };
      const fail = (error: unknown) => {
        cleanup();
        reject(error);
      };
      const cancel = () => fail(abortError());
      const onError = () => fail(Error('No se pudo ejecutar el lector avanzado.'));
      const onMessage = (e: MessageEvent) => {
        const m = e.data;
        if (m?.kind !== 'worker-transport-response' || m.requestId !== requestId) return;
        if (m.status === 'success') {
          cleanup();
          resolve(m.payload as T);
        } else fail(Error(m.error?.message || 'Error del lector avanzado.'));
      };
      const timer = setTimeout(() => fail(Error('El lector local no respondió.')), timeout);
      this.signal.addEventListener('abort', cancel, { once: true });
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      worker.addEventListener('messageerror', onError);
      try {
        worker.postMessage(
          { kind: 'worker-transport-request', type, payload, requestId },
          transfer
        );
      } catch (e) {
        fail(e);
      }
    });
  }

  private async initialize() {
    const base = new URL('./paddle-ocr-v1/', document.baseURI);
    this.worker = new Worker(new URL('worker.js', base), { type: 'module' });
    await this.request(
      'init',
      {
        options: {
          pipelineConfig: {
            pipelineName: 'OCR',
            raw: {},
            warnings: [],
            unsupportedFeatures: [],
            modelSelection: {
              textDetectionModelName: 'PP-OCRv5_mobile_det',
              textRecognitionModelName: 'latin_PP-OCRv5_mobile_rec',
            },
            assets: {
              det: { url: new URL('PP-OCRv5_mobile_det_onnx_infer.tar', base).href },
              rec: { url: new URL('latin_PP-OCRv5_mobile_rec_onnx_infer.tar', base).href },
            },
            runtimeDefaults: {
              text_det_limit_side_len: 1600,
              text_det_limit_type: 'max',
              text_det_max_side_limit: 2400,
              text_det_thresh: 0.3,
              text_det_box_thresh: 0.6,
              text_det_unclip_ratio: 1.5,
              text_rec_score_thresh: 0,
            },
            pipelineBatchSize: 1,
            textDetectionBatchSize: 1,
            textRecognitionBatchSize: 4,
          },
          ortOptions: {
            backend: 'wasm',
            wasmPaths: base.href,
            numThreads: 1,
            disableWasmProxy: true,
          },
        },
      },
      75_000
    );
    this.initialized = true;
  }

  async read(
    input: File | HTMLCanvasElement,
    onProgress: (message: string) => void,
    label: string
  ) {
    let canvas: HTMLCanvasElement | undefined;
    let bitmap: ImageBitmap | undefined;
    try {
      if (this.signal.aborted) throw abortError();
      if (!this.initialized) {
        onProgress('Preparando lectura…');
        await this.initialize();
      }
      onProgress(label);
      canvas = await prepareImage(input, false);
      if (this.signal.aborted) throw abortError();
      bitmap = await createImageBitmap(canvas);
      if (this.signal.aborted) throw abortError();
      const [result] = await this.request<Result[]>(
        'predict',
        { sources: [{ kind: 'imageBitmap', imageBitmap: bitmap }], params: {} },
        55_000,
        [bitmap]
      );
      if (!result) throw Error('Sin resultado OCR');
      const text = orderOcrLines(result.items, result.image.width);
      return { text, uncertain: needsFallback(result.items, result.metrics.detectedBoxes), uncertainTexts: result.items.filter(l => !Number.isFinite(l.score) || l.score < 0.65).map(l => l.text) };
    } finally {
      bitmap?.close();
      if (canvas) {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
  }
}
