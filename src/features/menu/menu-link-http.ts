const MAX_BYTES = 30 * 1024 * 1024;
export const MAX_HTML = 2 * 1024 * 1024;

export function publicMenuUrl(value: string): URL {
  let url: URL;
  try { url = new URL(value.trim()); } catch { throw Error('Introduce un enlace completo (https://…).'); }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') ||
      !host.includes('.') || /^(?:\d+(?:\.\d+){3}|\[.*\])$/.test(host) || /\.(?:local|localhost|internal|test)$/.test(host) || host === 'localhost')
    throw Error('Usa un enlace HTTPS público de la carta.');
  url.hash = '';
  return url;
}

export async function download(url: URL, signal: AbortSignal, options?: { json: string }): Promise<{ bytes: Uint8Array<ArrayBuffer>; type: string; url: URL }> {
  const timer = new AbortController();
  const abort = () => timer.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  const timeout = setTimeout(abort, 20000);
  try {
    let response: Response;
    try {
      response = await fetch(url.href, { signal: timer.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', ...(options ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: options.json, redirect: 'error' } : {}) });
    } catch {
      if (signal.aborted) throw new DOMException('Cancelado', 'AbortError');
      throw Error('No se puede leer esta web directamente. Descarga la carta o haz una captura y súbela.');
    }
    const finalUrl = publicMenuUrl(response.url || url.href);
    if (!response.ok) throw Error('El enlace no está disponible. Comprueba que sea público.');
    const type = (response.headers.get('content-type') || '').split(';')[0].toLowerCase();
    const limit = options || type === 'text/html' ? MAX_HTML : MAX_BYTES;
    if (Number(response.headers.get('content-length')) > limit) throw Error('El archivo del enlace es demasiado grande.');
    const reader = response.body?.getReader();
    if (!reader) throw Error('El enlace no contiene una carta legible.');
    let size = 0;
    const chunks: Uint8Array[] = [];
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) throw Error('El archivo del enlace es demasiado grande.');
        chunks.push(value);
      }
    } finally { await reader.cancel().catch(() => {}); }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return { bytes, type, url: finalUrl };
  } catch (error) {
    if (timer.signal.aborted && !signal.aborted) throw Error('La carta ha tardado demasiado en descargarse. Prueba de nuevo o sube una captura.');
    throw error;
  } finally { clearTimeout(timeout); signal.removeEventListener('abort', abort); }
}

