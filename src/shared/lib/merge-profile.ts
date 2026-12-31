import type { Profile } from '../domain';
import { same } from './equality';
export function mergeProfile(local: Profile, remote: Profile, base: Profile): Profile {
  const result = { ...remote };
  for (const key of ['name', 'dueDate', 'trimester', 'stageMode', 'conditions'] as const) {
    if (!same(local[key], base[key])) Object.assign(result, { [key]: local[key] });
  }
  return result;
}
