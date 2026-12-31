import type { Worker } from 'tesseract.js';
import { PSM, createWorker } from 'tesseract.js';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
const MAX_SIZE = 30 * 1024 * 1024,
  MAX_FILES = 12,
  MAX_PAGES = 20;
// Bound memory on mobile; improve exposure/contrast without destructive thresholding.
async function prepareImage(input: File | HTMLCanvasElement): Promise<HTMLCanvasElement> {
  let source: HTMLCanvasElement | ImageBitmap | HTMLImageElement;
  let release = () => {};
  if (input instanceof HTMLCanvasElement) source = input;
  else {
    try {
      const bitmap = await createImageBitmap(input, { imageOrientation: 'from-image' });
      source = bitmap;
      release = () => bitmap.close();
    } catch {
      const url = URL.createObjectURL(input);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        source = image;
        release = () => URL.revokeObjectURL(url);
      } catch (e) {
        URL.revokeObjectURL(url);
        throw e;
      }
    }
  }
  try {
    const w = source.width,
      h = source.height;
    if (!w || !h) throw Error('Imagen vacía');
    const scale = Math.min(
      2400 / Math.max(w, h),
      Math.sqrt(4_000_000 / (w * h)),
      Math.max(1, 1500 / Math.max(w, h))
    );
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw Error('No se pudo preparar la imagen.');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height),
      data = image.data,
      hist = new Uint32Array(256);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
      data[i] = data[i + 1] = data[i + 2] = gray;
      hist[gray]++;
    }
    const n = data.length / 4;
    let low = 0,
      high = 255;
    for (; low < 255; low++) {
      sum += hist[low];
      if (sum >= n * 0.02) break;
    }
    sum = 0;
    for (; high > 0; high--) {
      sum += hist[high];
      if (sum >= n * 0.02) break;
    }
    const range = Math.max(64, high - low),
      center = (high + low) / 2;
    const gain = Math.min(2.4, 255 / range);
    for (let i = 0; i < data.length; i += 4) {
      const gray = Math.max(0, Math.min(255, (data[i] - center) * gain + 127.5));
      data[i] = data[i + 1] = data[i + 2] = gray;
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
  } finally {
    release();
  }
}
export async function extractMenu(
  files: File[],
  onProgress: (message: string) => void,
  signal: AbortSignal
): Promise<string> {
  if (!files.length) throw Error('Selecciona al menos una imagen o PDF.');
  if (files.length > MAX_FILES) throw Error('Selecciona hasta 12 archivos por consulta.');
  if (files.some((f) => f.size > MAX_SIZE)) throw Error('Cada archivo debe ocupar menos de 30 MB.');
  let worker: Worker | undefined;
  let aborted = false,
    currentLabel = '';
  const abort = () => {
    aborted = true;
    void worker?.terminate();
  };
  signal.addEventListener('abort', abort, { once: true });
  function ensure() {
    if (aborted || signal.aborted) throw new DOMException('Cancelado', 'AbortError');
  }
  async function recognize(input: File | HTMLCanvasElement, label: string) {
    ensure();
    if (!worker) {
      onProgress('Preparando el lector de texto en español…');
      worker = await createWorker('spa+eng', 1, {
        workerPath: new URL(workerUrl, location.href).href,
        corePath: new URL('./ocr-assets/', document.baseURI).href,
        langPath: new URL('./ocr-assets/', document.baseURI).href,
        logger: (m) => {
          if (m.status === 'recognizing text')
            onProgress(currentLabel + ' · ' + Math.round(m.progress * 100) + ' %');
        },
      });
    }
    ensure();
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
      await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
      const first = (
        await worker.recognize(input instanceof HTMLCanvasElement ? input : prepared || input)
      ).data;
      ensure();
      if (first.confidence >= 76 && first.text.trim().length >= 10) return first.text;
      currentLabel = label + ' · segunda lectura';
      onProgress(currentLabel);
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
      const second = (
        await worker.recognize(input instanceof HTMLCanvasElement ? prepared || input : input)
      ).data;
      ensure();
      const length = (s: string) => s.replace(/\s/g, '').length;
      return (second.confidence > first.confidence + 4 &&
        length(second.text) >= length(first.text) * 0.8) ||
        (!length(first.text) && length(second.text))
        ? second.text
        : first.text;
    } finally {
      if (prepared) {
        prepared.width = 0;
        prepared.height = 0;
      }
    }
  }
  const outputs: string[] = [];
  try {
    for (const [i, file] of files.entries()) {
      ensure();
      const label = `Archivo ${i + 1} de ${files.length}`;
      onProgress(label);
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        const pdfjs = await import('pdfjs-dist');
        const pdfWorker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;
        const doc = await pdfjs.getDocument({
          data: new Uint8Array(await file.arrayBuffer()),
          isEvalSupported: false,
          cMapUrl: new URL('./pdf-cmaps/', document.baseURI).href,
          cMapPacked: true,
          standardFontDataUrl: new URL('./pdf-fonts/', document.baseURI).href,
        }).promise;
        try {
          if (doc.numPages > MAX_PAGES)
            throw Error('El PDF supera 20 páginas. Divídelo en archivos más pequeños.');
          for (let p = 1; p <= doc.numPages; p++) {
            ensure();
            const page = await doc.getPage(p);
            onProgress(label + ` · página ${p}/${doc.numPages}`);
            const content = await page.getTextContent();
            const rows = new Map<number, { x: number; text: string }[]>();
            for (const item of content.items) {
              if ('str' in item && item.str.trim()) {
                const y = Math.round(item.transform[5] / 3) * 3;
                const row = rows.get(y) || [];
                row.push({ x: item.transform[4], text: item.str });
                rows.set(y, row);
              }
            }
            const extracted = [...rows.entries()]
              .sort((a, b) => b[0] - a[0])
              .map(([, row]) =>
                row
                  .sort((a, b) => a.x - b.x)
                  .map((i) => i.text)
                  .join(' ')
              )
              .join('\n');
            if (extracted.trim().length > 20) outputs.push(extracted);
            else {
              const base = page.getViewport({ scale: 1 });
              const view = page.getViewport({
                scale: Math.min(
                  1.75,
                  2400 / Math.max(base.width, base.height),
                  Math.sqrt(4_000_000 / (base.width * base.height))
                ),
              });
              const canvas = document.createElement('canvas');
              canvas.width = Math.ceil(view.width);
              canvas.height = Math.ceil(view.height);
              const ctx = canvas.getContext('2d');
              if (!ctx) throw Error('No se pudo preparar la página.');
              await page.render({ canvasContext: ctx, viewport: view }).promise;
              outputs.push(await recognize(canvas, label + ` · página ${p}/${doc.numPages}`));
              canvas.width = 0;
              canvas.height = 0;
            }
            page.cleanup();
          }
        } finally {
          await doc.destroy();
        }
      } else if (
        file.type.startsWith('image/') ||
        /\.(jpe?g|png|webp|bmp|heic|heif|tiff?)$/i.test(file.name)
      ) {
        outputs.push(await recognize(file, label + ' · leyendo imagen'));
      } else throw Error('Formato no admitido. Usa una imagen o PDF.');
    }
    const result = outputs.join('\n\n').trim();
    if (!result)
      throw Error('No se ha podido leer texto. Prueba otra foto o pega el texto manualmente.');
    return result;
  } finally {
    signal.removeEventListener('abort', abort);
    if (worker)
      try {
        await worker.terminate();
      } catch {
        /* already terminated */
      }
  }
}
