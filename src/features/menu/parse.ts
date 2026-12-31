const section = /^(?:entrantes(?: (?:fr[ií]os|calientes))?|postres(?: caseros)?|bebidas|principales|primeros(?: platos)?|segundos(?: platos)?|carnes|pescados(?: y mariscos)?|men[uú](?: del d[ií]a)?|al[eé]rgenos|precio|carta(?: de temporada)?|tapas|raciones|suplementos|iva incluido|para compartir|mollets|molletes|arroces|ensaladas|hamburguesas|bocadillos|sugerencias(?: del d[ií]a)?)\s*[:.]?$/i;
export const MAX_MENU_DISHES = 200;
export function splitMenu(text: string): string[] {
  const joined: string[] = [];
  let previousWasDish = false;
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw
      .replace(/^\s*[-•–]\s*/, '')
      // Trailing prices and dot leaders, not temperatures or ingredient quantities.
      .replace(/(?:\s+[.·…]{2,}\s*|\s+)\d{1,3}(?:[.,]\d{1,2})?\s*(?:€|eur)\s*$/i, '')
      .replace(/\s+[.·…]{2,}\s*\d{1,3}(?:[.,]\d{1,2})?\s*$/, '')
      .trim();
    if (!line || section.test(line)) {
      previousWasDish = false;
      continue;
    }
    if (!/[a-záéíóúñü]/i.test(line) || line.length <= 2 || /^(?:eur|ud|uds|unidad|unidades|kg)$/i.test(line)) continue;
    if (previousWasDish && (
      /^[,(]/.test(line) || /[,(:]$/.test(joined[joined.length - 1]) ||
      /^(?:con|sin|acompañado de|acompañada de|servido con|servida con)\s+/i.test(line)
    )) joined[joined.length - 1] += ' ' + line;
    else joined.push(line);
    previousWasDish = true;
  }
  return joined.slice(0, MAX_MENU_DISHES);
}
