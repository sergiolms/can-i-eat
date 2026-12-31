export type OcrLine = { text: string; score: number; poly: readonly (readonly number[])[] };

type Box = { text: string; left: number; right: number; top: number; bottom: number; cy: number };

// Read each column top-to-bottom when there is a clear gutter between two groups.
// Full-width headers are boundaries, not part of either column.
export function orderOcrLines(lines: readonly OcrLine[], width: number): string {
  const boxes: Box[] = lines
    .filter((l) => l.text.trim() && l.poly.length)
    .map((l) => {
      const xs = l.poly.map((p) => p[0]),
        ys = l.poly.map((p) => p[1]);
      const left = Math.min(...xs),
        right = Math.max(...xs),
        top = Math.min(...ys),
        bottom = Math.max(...ys);
      return { text: l.text.trim(), left, right, top, bottom, cy: (top + bottom) / 2 };
    })
    .filter((b) => [b.left, b.right, b.top, b.bottom].every(Number.isFinite));
  const rowOrder = (group: Box[]) => {
    const sorted = [...group].sort((a, b) => a.cy - b.cy);
    const rows: Box[][] = [];
    for (const box of sorted) {
      const row = rows.at(-1),
        anchor = row?.[0];
      if (
        anchor &&
        Math.abs(box.cy - anchor.cy) <=
          Math.max(3, Math.min(box.bottom - box.top, anchor.bottom - anchor.top) * 0.5)
      )
        row.push(box);
      else rows.push([box]);
    }
    // Join nearby fragments of the same line (e.g. "sin" + "pasteurizar"),
    // but do not merge distant columns or price-only fragments.
    return rows.flatMap((row) => {
      const groups: { text: string; last: Box }[] = [];
      for (const b of row.sort((a, b) => a.left - b.left)) {
        const prior = groups.at(-1),
          h = Math.min(b.bottom - b.top, prior ? prior.last.bottom - prior.last.top : 0);
        const gap = prior ? b.left - prior.last.right : Infinity;
        if (
          prior &&
          gap >= -h * 0.25 &&
          gap <= h * 1.25 &&
          /\p{L}/u.test(prior.last.text) &&
          /\p{L}/u.test(b.text)
        ) {
          prior.text += ' ' + b.text;
          prior.last = b;
        } else groups.push({ text: b.text, last: b });
      }
      return groups.map((g) => g.text);
    });
  };
  if (!width || boxes.length < 6) return rowOrder(boxes).join('\n');
  // Price-only right column isn't a second menu column.
  const textBoxes = boxes.filter((b) => /\p{L}{2}/u.test(b.text));
  const gutter = width * 0.025;
  let best: { split: number; score: number } | undefined;
  for (let split = width * 0.32; split <= width * 0.68; split += width * 0.02) {
    const left = textBoxes.filter((b) => b.right <= split - gutter);
    const right = textBoxes.filter((b) => b.left >= split + gutter);
    const spanning = textBoxes.length - left.length - right.length;
    if (left.length < 3 || right.length < 3 || spanning > Math.max(2, textBoxes.length * 0.22))
      continue;
    const overlap =
      Math.min(Math.max(...left.map((b) => b.bottom)), Math.max(...right.map((b) => b.bottom))) -
      Math.max(Math.min(...left.map((b) => b.top)), Math.min(...right.map((b) => b.top)));
    if (overlap <= 0) continue;
    const score = Math.min(left.length, right.length) - spanning * 2;
    if (!best || score > best.score) best = { split, score };
  }
  if (!best) return rowOrder(boxes).join('\n');
  const split = best.split;
  const headers = boxes
    .filter((b) => b.left < split + gutter && b.right > split - gutter)
    .sort((a, b) => a.cy - b.cy);
  const remaining = boxes.filter((b) => !headers.includes(b));
  const result: string[] = [];
  let previous = -Infinity;
  for (const header of [...headers, { cy: Infinity, text: '' }]) {
    const band = remaining.filter((b) => b.cy >= previous && b.cy < header.cy);
    result.push(
      ...rowOrder(band.filter((b) => b.left < split)),
      ...rowOrder(band.filter((b) => b.left >= split))
    );
    if (header.text) result.push(header.text);
    previous = header.cy;
  }
  return result.join('\n');
}

export function needsFallback(lines: readonly OcrLine[], detectedBoxes: number): boolean {
  const readable = lines.filter((l) => l.text.trim());
  if (
    !readable.length ||
    readable
      .map((l) => l.text)
      .join('')
      .replace(/\s/g, '').length < 8
  )
    return true;
  const low = readable.filter((l) => !Number.isFinite(l.score) || l.score < 0.65).length;
  return (
    readable.some((l) => l.score < 0.45) ||
    low / readable.length > 0.25 ||
    (detectedBoxes > 0 && readable.length / detectedBoxes < 0.7)
  );
}
