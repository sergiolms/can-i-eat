import { normalize } from '../domain';
// Search only: approximate matches never become input to the safety rules automatically.
const STOP = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'en', 'con', 'y', 'a']);
const words = (s: string) => s.split(' ').filter((x) => x && !STOP.has(x));
function distance(a: string, b: string) {
  let prior = new Uint16Array(b.length + 1),
    prev = Uint16Array.from({ length: b.length + 1 }, (_, i) => i),
    row = new Uint16Array(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        row[j] = Math.min(row[j], prior[j - 2] + 1);
    }
    const reuse = prior;
    prior = prev;
    prev = row;
    row = reuse;
  }
  return prev[b.length];
}
function wordScore(q: string, w: string) {
  if (q === w) return 0;
  if (w.startsWith(q)) return 1 + Math.min(0.8, (w.length - q.length) / 20);
  if (q.length >= 3 && w.includes(q)) return 3;
  if (q.length < 3 || q.length > 48 || w.length > 48) return Infinity;
  const allowed = q.length >= 6 ? 2 : 1;
  if (Math.abs(q.length - w.length) <= allowed) {
    const n = distance(q, w);
    if (n <= allowed) return 5 + n;
  }
  // Abbreviated, ordered subsequences (e.g. "jmn" -> "jamon").
  if (q[0] === w[0] && q.length / w.length >= 0.55) {
    let i = 0;
    for (const c of w) {
      if (c === q[i]) i++;
    }
    if (i === q.length) return 8;
  }
  return Infinity;
}
export function matchScore(query: string, target: string) {
  return normalizedScore(normalize(query), normalize(target));
}
export function normalizedScore(q: string, t: string) {
  if (!q || !t) return Infinity;
  if (q === t) return 0;
  if (t.startsWith(q)) return 10 + Math.min(3, (t.length - q.length) / 20);
  if (t.includes(q)) return 15 + Math.min(3, (t.length - q.length) / 20);
  // Bound work for pasted paragraphs. Each meaningful word must match a different target word.
  if (q.length > 100) return Infinity;
  const qw = words(q),
    tw = words(t);
  if (!qw.length || qw.length > tw.length || qw.length > 12) return Infinity;
  const used = new Set<number>();
  let cost = 0;
  for (const a of qw) {
    let best = Infinity,
      index = -1;
    for (let i = 0; i < tw.length; i++) {
      if (used.has(i)) continue;
      const score = wordScore(a, tw[i]);
      if (score < best) {
        best = score;
        index = i;
      }
    }
    if (index < 0) return Infinity;
    used.add(index);
    cost += best;
  }
  return 20 + cost / qw.length + (tw.length - qw.length) * 0.2;
}
