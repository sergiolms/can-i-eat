import type { MenuReading } from '../../shared/domain';
import { download, MAX_HTML, publicMenuUrl } from './menu-link-http';
import { readQamareroMenu, qamareroSlug } from './providers/qamarero';
export { publicMenuUrl } from './menu-link-http';

function clean(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 500);
}
type LinkContent = { files: File[] } | { text: string; uncertain: boolean } | { lines: string[]; readings: (MenuReading | null)[]; uncertain: boolean };
function collectStructured(node: unknown, found: string[], depth = 0) {
  if (!node || typeof node !== 'object' || depth > 30 || found.length >= 250) return;
  if (Array.isArray(node)) { for (const item of node) collectStructured(item, found, depth + 1); return; }
  const obj = node as Record<string, unknown>;
  const types = [obj['@type']].flat().map(x => String(x).split('/').pop());
  if (types.includes('MenuItem') && typeof obj.name === 'string') {
    const name = clean(obj.name);
    const description = typeof obj.description === 'string' ? clean(obj.description) : '';
    if (name) found.push(name + (description ? ': ' + description : ''));
  }
  for (const value of Object.values(obj)) collectStructured(value, found, depth + 1);
}

/** Parse in an inert template: no third-party scripts, frames or images are loaded. */
export function parseMenuHtml(html: string, url: URL): { text: string; uncertain: boolean } | { pdf: URL } {
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = template.content;
  const structured: string[] = [];
  for (const script of root.querySelectorAll('script[type="application/ld+json"]')) {
    try { collectStructured(JSON.parse(script.textContent || ''), structured); } catch { /* malformed metadata */ }
  }
  if (structured.length) return { text: [...new Set(structured)].join('\n\n'), uncertain: false };
  root.querySelectorAll('script,style,noscript,nav,header,footer,aside,form,iframe,svg,[hidden],[aria-hidden="true"],[role="navigation"]').forEach(el => el.remove());
  const items = [...root.querySelectorAll('[itemtype*="MenuItem"],.menu-item,.dish,.menu-dish,.carta-plato')];
  const dishes = items.map(el => {
    const name = el.querySelector('[itemprop="name"],.menu-item-name,.dish-name,h2,h3,h4');
    const desc = el.querySelector('[itemprop="description"],.menu-item-description,.dish-description,p');
    return name ? clean(name.textContent || '') + (desc ? ': ' + clean(desc.textContent || '') : '') : '';
  }).filter(Boolean);
  if (dishes.length) return { text: [...new Set(dishes)].join('\n\n'), uncertain: false };
  const pdfLinks = [...root.querySelectorAll('a[href],object[data],embed[src]')].flatMap(el => {
    try {
      const target = publicMenuUrl(new URL(el.getAttribute('href') || el.getAttribute('data') || el.getAttribute('src') || '', url).href);
      return /\.pdf$/i.test(target.pathname) ? [target.href] : [];
    } catch { return []; }
  });
  const distinct = [...new Set(pdfLinks)];
  if (distinct.length === 1) return { pdf: publicMenuUrl(distinct[0]) };
  if (distinct.length > 1) throw Error('Esta página contiene varios PDF. Copia el enlace de la carta concreta.');
  const main = root.querySelector('main,[role="main"],article,.menu,.carta') || root;
  const lines = [...main.querySelectorAll('h2,h3,h4,h5,p,li,td')].filter(el => !el.querySelector('h2,h3,h4,h5,p,li,td'))
    .map(el => clean(el.textContent || '')).filter(line => line.length > 2);
  const menuEvidence = /\b(carta|men[uú]|entrantes|postres|platos)\b/i.test(clean(main.textContent || '').slice(0, 500)) ||
    lines.some(line => /\d+[,.]\d{2}\s*€|\d+\s*€/.test(line));
  if (!menuEvidence || lines.length < 2) throw Error('No hemos encontrado una carta legible en la web. Sube el PDF o una captura.');
  return { text: [...new Set(lines)].slice(0, 250).join('\n'), uncertain: true };
}

export async function readMenuLink(value: string, signal: AbortSignal): Promise<LinkContent> {
  let url = publicMenuUrl(value);
  const slug = qamareroSlug(url);
  if (slug) return readQamareroMenu(slug, signal);
  for (let depth = 0; depth < 2; depth++) {
    const response = await download(url, signal);
    const redirectedSlug = qamareroSlug(response.url);
    if (redirectedSlug) return readQamareroMenu(redirectedSlug, signal);
    const head = new TextDecoder().decode(response.bytes.subarray(0, 1024));
    if (head.startsWith('%PDF-')) return { files: [new File([response.bytes], 'carta.pdf', { type: 'application/pdf' })] };
    if (['image/jpeg','image/png','image/webp','image/gif','image/bmp','image/avif'].includes(response.type))
      return { files: [new File([response.bytes], 'carta.' + response.type.split('/')[1], { type: response.type })] };
    if (response.type === 'text/plain') return { text: new TextDecoder().decode(response.bytes), uncertain: true };
    if (response.type === 'text/html' || /^\s*<(?:!doctype|html)/i.test(head)) {
      if (response.bytes.byteLength > MAX_HTML) throw Error('La página es demasiado grande. Sube el PDF o una captura.');
      const parsed = parseMenuHtml(new TextDecoder().decode(response.bytes), response.url);
      if ('pdf' in parsed) { url = parsed.pdf; continue; }
      return parsed;
    }
    throw Error('El enlace debe contener una carta web, PDF o imagen.');
  }
  throw Error('Copia el enlace directo al PDF o sube una captura de la carta.');
}
