import { INGREDIENTS } from '../menu';
import { normalize, ORDER, type Entry, type Finding, type MenuReading, type Profile, type Status } from '../../shared/domain';
import { analyze, overall } from '../food-safety';
// A spelling repair may add information but never erase a known risk from the
// printed reading. A speculative alternative is evidence to check, not fact.
export function assessMenuDish(name: string, profile: Profile, reading?: MenuReading | null): Finding[] {
  const findings = [...analyze(name, profile, 'menu', undefined, reading?.declaredAllergens)];
  // A beverage's brand may not identify its alcohol content. The restaurant's
  // category is supporting evidence, not proof for every individual variant.
  if (reading?.category && /\b(cervezas?|vinos?|cavas?|licores?|combinados?|cocktails?|cocteles?|destilados?)\b/.test(normalize(reading.category)) &&
      !findings.some(f => f.id === 'alcohol' || f.id === 'no-alcohol')) {
    findings.push({ id: 'alcohol-category', status: 'check', title: 'Comprueba el alcohol',
      detail: 'La carta incluye esta bebida en «' + reading.category + '». El nombre no confirma su contenido de alcohol.',
      question: '¿Es una bebida 0,0 %?', source: 'aesan' });
  }
  const specificRisk = (f: Finding) => (f.status === 'avoid' || f.status === 'check') &&
    !['unknown', 'catalog-only'].includes(f.id);
  if (reading?.original) {
    for (const f of analyze(reading.original, profile, 'menu').filter(specificRisk)) {
      const index = findings.findIndex(current => current.id === f.id);
      if (index < 0) findings.push(f);
      else if (ORDER.indexOf(f.status) < ORDER.indexOf(findings[index].status)) findings[index] = f;
    }
  }
  if (reading?.alternative) {
    const possible = analyze(reading.alternative, profile, 'menu').find(f => specificRisk(f) &&
      !findings.some(current => current.id === f.id && ORDER.indexOf(current.status) <= ORDER.indexOf(f.status)));
    if (possible) findings.push({
      id: 'ocr-uncertain', status: 'check', title: 'Ingrediente por confirmar',
      detail: 'La carta podría indicar «' + reading.alternative + '». ' + possible.detail,
      question: possible.question || '¿Puedes confirmar los ingredientes?', source: possible.source,
    });
  }
  if (reading?.uncertain && !findings.some(f => f.id === 'ocr-uncertain')) findings.push({
    id: 'ocr-uncertain', status: 'check', title: 'Lectura por confirmar',
    detail: 'No se ha podido leer con suficiente nitidez una parte de este plato.',
    question: '¿Puedes confirmar el nombre y los ingredientes?', source: 'aesan',
  });
  const possibleIngredients = (reading?.possibleIngredients || []).filter(name => INGREDIENTS.some(allowed => allowed === name));
  const relevant = possibleIngredients.flatMap(name => {
    const risk = analyze(name, profile, 'menu').find(f => specificRisk(f) && !!f.matched &&
      !findings.some(current => current.id === f.id && !!current.matched && ORDER.indexOf(current.status) <= ORDER.indexOf(f.status)));
    return risk ? [{ name, risk }] : [];
  });
  if (relevant.length) {
    const names = relevant.map(item => item.name).join(', ');
    findings.push({
      id: 'ai-possible', status: 'check', title: 'Ingredientes por confirmar',
      detail: 'La interpretación local sugiere ingredientes habituales que no constan en la carta. No están confirmados.',
      question: '¿El plato lleva ' + names + '?', source: relevant[0].risk.source,
    });
  }
  return findings;
}
export type AssessedDish = { name: string; index: number; findings: Finding[]; status: Status };
export function assessEntry(entry: Entry, profile: Profile) {
  const groups: Record<Status, AssessedDish[]> = { avoid: [], check: [], unknown: [], ok: [] };
  const dishes: AssessedDish[] = [];
  const findings =
    entry.kind === 'menu' ? [] : analyze(entry.name, profile, entry.kind, entry.product);
  if (entry.kind === 'menu') {
    for (const [index, name] of (entry.lines || []).entries()) {
      const findings = assessMenuDish(name, profile, entry.menuReadings?.[index]),
        status = overall(findings);
      const dish = { index, name, findings, status };
      dishes.push(dish);
      groups[status].push(dish);
    }
  }
  const counts = {
    avoid: groups.avoid.length,
    check: groups.check.length,
    unknown: groups.unknown.length,
    ok: groups.ok.length,
  };
  const summary =
    entry.kind === 'menu'
      ? ORDER.find((status) => counts[status] > 0) || 'unknown'
      : overall(findings);
  return { dishes, findings, groups, counts, summary };
}
