import { normalize, type MenuReading } from '../../shared/domain';
import { applyOcrCorrections, cleanOcrText, suggestOcrCorrections } from './ocr-cleanup';
import { splitMenu } from './parse';

// OCR repair is intentionally not an unrestricted spellchecker. Common visual
// errors and known culinary typos can be fixed; ambiguous words stay intact.
export function interpretMenu(text: string, uncertainTexts: string[] = []): { lines: string[]; readings: (MenuReading | null)[] } {
  const lines: string[] = [];
  const readings: (MenuReading | null)[] = [];
  const originalLines = splitMenu(text.split(/\r?\n\s*\r?\n/).map(cleanOcrText).join('\n\n'));
  const suggestions = suggestOcrCorrections(originalLines.join('\n'));
  const automatic = suggestions.filter((c) => c.likely);
  const tentative = suggestions.filter((c) => !c.likely);
  const unclear = uncertainTexts.map(normalize).filter(t => t.length >= 3);
  for (const original of originalLines) {
    const name = applyOcrCorrections(original, automatic);
    const alternative = applyOcrCorrections(name, tentative);
    const changed = normalize(original) !== normalize(name);
    const key = normalize(original);
    const uncertain = unclear.some(t => (' ' + key + ' ').includes(' ' + t + ' ') || (' ' + t + ' ').includes(' ' + key + ' '));
    lines.push(name);
    readings.push(changed || name !== alternative || uncertain
      ? { ...(changed ? { original } : {}), ...(name !== alternative ? { alternative } : {}), ...(uncertain ? { uncertain: true } : {}) }
      : null);
  }
  return { lines, readings };
}
