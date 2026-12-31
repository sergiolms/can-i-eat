import { ORDER, type Entry, type Finding, type Profile, type Status } from '../../shared/domain';
import { analyze, overall } from '../food-safety';
export type AssessedDish = { name: string; index: number; findings: Finding[]; status: Status };
export function assessEntry(entry: Entry, profile: Profile) {
  const groups: Record<Status, AssessedDish[]> = { avoid: [], check: [], unknown: [], ok: [] };
  const dishes: AssessedDish[] = [];
  const findings =
    entry.kind === 'menu' ? [] : analyze(entry.name, profile, entry.kind, entry.product);
  if (entry.kind === 'menu') {
    for (const [index, name] of (entry.lines || []).entries()) {
      const findings = analyze(name, profile, 'menu'),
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
