import type { Worker, Page } from 'tesseract.js';
import { PSM, createWorker } from 'tesseract.js';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import { prepareImage } from './prepare-image';
export function createTesseractReader(onProgress: (message: string) => void, signal: AbortSignal) {
  let worker: Worker | undefined;
  let currentLabel = '';
  const abort = () => {
    void worker?.terminate();
  };
  signal.addEventListener('abort', abort, { once: true });
  function ensure() {
    if (signal.aborted) throw new DOMException('Cancelado', 'AbortError');
  }
  function interruptible<T>(promise: Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const cancel = () => {
        cleanup();
        reject(new DOMException('Cancelado', 'AbortError'));
      };
      const cleanup = () => signal.removeEventListener('abort', cancel);
      signal.addEventListener('abort', cancel, { once: true });
      promise.then(
        (value) => {
          cleanup();
          resolve(value);
        },
        (error) => {
          cleanup();
          reject(error);
        }
      );
      if (signal.aborted) cancel();
    });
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
        logger: (m) => {
          if (m.status === 'recognizing text')
            onProgress(currentLabel + ' · ' + Math.round(m.progress * 100) + ' %');
        },
      });
      // createWorker may finish after cancellation; terminate the late worker too.
      void initializing.then(
        (w) => {
          if (signal.aborted) void w.terminate();
        },
        () => {}
      );
      worker = await interruptible(initializing);
    }
    if (signal.aborted) {
      await worker.terminate();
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
      await interruptible(worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO }));
      const first = (
        await interruptible(
          worker.recognize(input instanceof HTMLCanvasElement ? input : prepared || input, {}, { text: true, blocks: true })
        )
      ).data;
      ensure();
      if (first.confidence >= 76 && first.text.trim().length >= 10) return reading(first);
      currentLabel = label + ' · segunda lectura';
      onProgress(currentLabel);
      await interruptible(worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT }));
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
      try {
        await worker?.terminate();
      } catch {
        /* already terminated */
      }
    },
  };
}
