import { describe, it, expect } from 'vitest';
import { LruCache } from '../src/shared/lib/lru-cache';
import { recordEntry, toggleFavorite, foodEntry, menuEntry } from '../src/features/saved';
import { assessEntry } from '../src/features/results/assessment-model';
import { DEFAULT_PROFILE, ORDER } from '../src/shared/domain';
import { analyze, overall } from '../src/features/food-safety';

describe('reusable feature models', () => {
  it('evicts the least recently used value, not the most recently read', () => {
    const cache = new LruCache<string, number>(2);
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.get('a')).toBe(1);
    cache.set('c', 3);
    expect(cache.get('b')).toBeUndefined();
    cache.set('a', 4);
    expect(cache.get('a')).toBe(4);
    cache.clear();
    expect(cache.get('a')).toBeUndefined();
  });
  it('updates and bounds history while keeping favorites independent', () => {
    const first = foodEntry('kiwi', 1),
      second = foodEntry('miel', 2);
    expect(recordEntry([first, second], first, 3)).toEqual([{ ...first, created: 3 }, second]);
    const full = Array.from({ length: 100 }, (_, i) => foodEntry('food ' + i, i));
    expect(recordEntry(full, first, 3)).toHaveLength(100);
    expect(toggleFavorite(toggleFavorite([], first), first)).toEqual([]);
    expect(toggleFavorite([second], first)).toEqual([first, second]);
  });
  it('groups menu findings exactly once using the same safety rules', () => {
    const lines = ['Atún rojo', 'Miel', 'Queso', 'Especial de la casa', 'Miel'];
    const result = assessEntry(menuEntry(lines, 1), DEFAULT_PROFILE);
    const old = lines.map((name) => analyze(name, DEFAULT_PROFILE, 'menu'));
    expect(result.summary).toBe(overall(old.flat()));
    expect(result.dishes.map((d) => d.findings)).toEqual(old);
    for (const status of ORDER) {
      expect(result.groups[status].map((d) => d.index)).toEqual(
        old.flatMap((f, i) => (overall(f) === status ? [i] : [])),
      );
    }
    expect(Object.values(result.counts).reduce((a, b) => a + b, 0)).toBe(lines.length);
  });
});
