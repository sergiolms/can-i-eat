import type { Worker, Page } from 'tesseract.js';
import { PSM, createWorker } from 'tesseract.js';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import { prepareImage } from './prepare-image';
import { waitForWorkerTask } from './worker-task';
export function createTesseractReader(onProgress: (message: string) => void, signal: AbortSignal) {
  let worker: Worker | undefined;
  let currentLabel = '';
  const failure = new AbortController();
  const unavailable = () => Error('No se ha podido completar la lectura con el lector alternativo. Comprueba la conexión y vuelve a intentarlo.');
  const terminate = async (target: Worker | undefined) => {
    try { await target?.terminate(); } catch { /* worker already terminated */ }
  };
  const abort = () => { void terminate(worker); };
  signal.addEventListener('abort', abort, { once: true });
  function ensure() {
    if (signal.aborted) throw new DOMException('Cancelado', 'AbortError');
  }
  function interruptible<T>(promise: Promise<T>, timeoutMs = 60_000): Promise<T> {
    return waitForWorkerTask(promise, signal, failure.signal, timeoutMs);
  }
  function reading(page: Page) {
    return { text: page.text, uncertainTexts: (page.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines))
      .filter(l => l.confidence < 72 || l.words.some(w => w.confidence < 55)).map(l => l.text) };
  }
  async function recognize(input: File | HTMLCanvasElement, label: string) {
    ensure();
    if (!worker) {
      onProgress('Preparando el lector de texto en español…');
      const initializing = createWorker('spa+eng', 1, {
        workerPath: new URL(workerUrl, location.href).href,
        corePath: new URL('./ocr-assets/', document.baseURI).href,
        langPath: new URL('./ocr-assets/', document.baseURI).href,
        // SDK v6 rejects a language-loading job but can leave createWorker's
        // outer promise pending. The callback also covers errors mid-reading.
        errorHandler: () => failure.abort(unavailable()),
        logger: (m) => {
          if (m.status === 'recognizing text')
            onProgress(currentLabel + ' · ' + Math.round(m.progress * 100) + ' %');
        },
      });
      // createWorker may finish after failure, timeout or cancellation.
      // Terminate a late worker instead of allowing an orphaned recognition.
      let abandoned = false;
      void initializing.then(w => {
        if (abandoned || signal.aborted || failure.signal.aborted) void terminate(w);
      }, () => {});
      try {
        worker = await interruptible(initializing, 90_000);
      } catch (error) {
        abandoned = true;
        throw error instanceof Error ? error : unavailable();
      }
    }
    if (signal.aborted) {
      await terminate(worker);
      ensure();
    }
    currentLabel = label;
    onProgress(label);
    let prepared: HTMLCanvasElement | undefined;
    try {
      try {
        prepared = await prepareImage(input);
      } catch {
        /* original may still be readable */
      }
      ensure();
      await interruptible(worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO }), 10_000);
      const first = (
        await interruptible(
          worker.recognize(input instanceof HTMLCanvasElement ? input : prepared || input, {}, { text: true, blocks: true })
        )
      ).data;
      ensure();
      if (first.confidence >= 76 && first.text.trim().length >= 10) return reading(first);
      currentLabel = label + ' · segunda lectura';
      onProgress(currentLabel);
      await interruptible(worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT }), 10_000);
      const second = (
        await interruptible(
          worker.recognize(input instanceof HTMLCanvasElement ? prepared || input : input, {}, { text: true, blocks: true })
        )
      ).data;
      ensure();
      const length = (s: string) => s.replace(/\s/g, '').length;
      return reading((second.confidence > first.confidence + 4 &&
        length(second.text) >= length(first.text) * 0.8) ||
        (!length(first.text) && length(second.text))
        ? second
        : first);
    } finally {
      if (prepared) {
        prepared.width = 0;
        prepared.height = 0;
      }
    }
  }
  return {
    read: recognize,
    close: async () => {
      signal.removeEventListener('abort', abort);
      await terminate(worker);
    },
  };
}
