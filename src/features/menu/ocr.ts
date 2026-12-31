import { PaddleReader } from './ocr/paddle';
const MAX_SIZE = 30 * 1024 * 1024,
  MAX_FILES = 12,
  MAX_PAGES = 20;
export async function extractMenu(
  files: File[],
  onProgress: (message: string) => void,
  signal: AbortSignal
): Promise<{ text: string; needsReview: boolean; usedFallback: boolean; uncertainTexts: string[] }> {
  if (!files.length) throw Error('Selecciona al menos una imagen o PDF.');
  if (files.length > MAX_FILES) throw Error('Selecciona hasta 12 archivos por consulta.');
  if (files.some((f) => f.size > MAX_SIZE)) throw Error('Cada archivo debe ocupar menos de 30 MB.');
  const paddle = new PaddleReader(signal);
  let legacy:
    | Awaited<ReturnType<typeof import('./ocr/tesseract').createTesseractReader>>
    | undefined;
  let advancedUnavailable = false,
    needsReview = false,
    usedFallback = false;
  const uncertainTexts: string[] = [];
  const abort = () => paddle.close();
  signal.addEventListener('abort', abort, { once: true });
  function ensure() {
    if (signal.aborted) throw new DOMException('Cancelado', 'AbortError');
  }
  async function recognize(input: File | HTMLCanvasElement, label: string) {
    ensure();
    let candidate = '';
    let candidateUncertain: string[] = [];
    if (!advancedUnavailable) {
      try {
        const result = await paddle.read(input, onProgress, label);
        ensure();
        candidate = result.text;
        candidateUncertain = result.uncertainTexts;
        if (!result.uncertain) {
          uncertainTexts.push(...candidateUncertain);
          return candidate;
        }
        needsReview = true;
        paddle.close(); // avoid two OCR runtimes in memory simultaneously
      } catch (e) {
        ensure();
        advancedUnavailable = true;
        paddle.close();
        console.info('Lector avanzado no disponible; se utiliza OCR alternativo.');
      }
    }
    ensure();
    usedFallback = true;
    onProgress(label + ' · leyendo texto');
    try {
      legacy ??= (await import('./ocr/tesseract')).createTesseractReader(onProgress, signal);
      ensure();
      const result = await legacy.read(input, label);
      ensure();
      // Keep the more complete reading; never synthesize missing ingredients.
      if (result.text.replace(/\s/g, '').length >= candidate.replace(/\s/g, '').length * 0.9) {
        uncertainTexts.push(...result.uncertainTexts);
        return result.text;
      }
      uncertainTexts.push(...candidateUncertain);
      return candidate;
    } catch (error) {
      ensure();
      if (candidate.trim()) { uncertainTexts.push(...candidateUncertain); return candidate; }
      throw error;
    } finally {
      if (!advancedUnavailable) {
        await legacy?.close();
        legacy = undefined;
      }
    }
  }
  const outputs: string[] = [];
  const append = (text: string, label: string) => {
    if (!text.trim())
      throw Error(
        label + ': no se ha podido leer texto. Prueba con otra foto.'
      );
    outputs.push(text);
  };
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
              const rendering = page.render({ canvasContext: ctx, viewport: view });
              const cancelRender = () => rendering.cancel();
              signal.addEventListener('abort', cancelRender, { once: true });
              try {
                await rendering.promise;
                append(
                  await recognize(canvas, label + ` · página ${p}/${doc.numPages}`),
                  label + ` · página ${p}/${doc.numPages}`
                );
              } finally {
                signal.removeEventListener('abort', cancelRender);
                canvas.width = 0;
                canvas.height = 0;
              }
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
        append(await recognize(file, label + ' · leyendo imagen'), label);
      } else throw Error('Formato no admitido. Usa una imagen o PDF.');
    }
    const result = outputs.join('\n\n').trim();
    if (!result)
      throw Error('No se ha podido leer texto. Prueba con otra foto.');
    return { text: result, needsReview, usedFallback, uncertainTexts };
  } finally {
    signal.removeEventListener('abort', abort);
    paddle.close();
    await legacy?.close();
  }
}
