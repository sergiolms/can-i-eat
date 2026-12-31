export function splitMenu(text: string): string[] {
  const lines = text
    .replace(/\r/g, '')
    .split(/\n+/)
    .map((x) =>
      x
        .replace(/^\s*[-•–]\s*/, '')
        .replace(/\s+\d{1,3}(?:[.,]\d{1,2})?\s*(?:€|eur)\s*$/i, '')
        .trim()
    )
    .filter(
      (x) =>
        x.length > 2 &&
        /[a-záéíóúñ]/i.test(x) &&
        !/^(?:entrantes|postres|bebidas|principales|carnes|pescados|menu|menú|alérgenos|alergenos|precio|carta|tapas|raciones|suplementos|iva incluido)\s*[:.]?$/i.test(
          x
        )
    );
  const joined: string[] = [];
  for (const l of lines) {
    if (
      joined.length &&
      (/^\(/.test(l) || /^[,]/.test(l) || /[,(:]$/.test(joined[joined.length - 1]))
    )
      joined[joined.length - 1] += ' ' + l;
    else joined.push(l);
  }
  return joined.slice(0, 200);
}
