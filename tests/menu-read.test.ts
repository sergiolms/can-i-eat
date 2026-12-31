import { describe, expect, it } from 'vitest';
import { interpretMenu } from '../src/features/menu/read-menu';
import { assessMenuDish } from '../src/features/results/assessment-model';
import { DEFAULT_PROFILE } from '../src/shared/domain';
import { overall } from '../src/features/food-safety';
import { validEntries } from '../src/features/account/account-data';
import { menuEntry } from '../src/features/saved';
describe('automatic menu reading', () => {
  it('removes section headings and prices, repairs known visual typos and preserves qualifiers', () => {
    const menu = interpretMenu('CARTA DE TEMPORADA\nMOLLETS\nJam0n serran0 8,50 €\nBerenena con cebolia\nQueso fresco\nsin pasteurizar\nPOSTRES\nMiel');
    expect(menu.lines).toEqual(['Jamón serrano','Berenjena con cebolla','Queso fresco sin pasteurizar','Miel']);
    expect(menu.readings[0]?.original).toBe('Jam0n serran0');
    expect(overall(assessMenuDish(menu.lines[0], DEFAULT_PROFILE, menu.readings[0]))).toBe('avoid');
    expect(overall(assessMenuDish(menu.lines[2], DEFAULT_PROFILE, menu.readings[2]))).toBe('avoid');
  });
  it('marks unclear OCR lines only, and avoids a green assessment for those lines', () => {
    const menu = interpretMenu('Pollo asado\nMiel\nJamán serrano', ['Pollo asado']);
    expect(menu.readings[0]?.uncertain).toBe(true);
    expect(menu.readings[1]).toBeNull();
    expect(menu.readings[2]?.alternative).toBe('Jamón serrano');
    expect(overall(assessMenuDish(menu.lines[0], DEFAULT_PROFILE, menu.readings[0]))).toBe('check');
    expect(overall(assessMenuDish(menu.lines[1], DEFAULT_PROFILE, menu.readings[1]))).toBe('ok');
    expect(assessMenuDish(menu.lines[2], DEFAULT_PROFILE, menu.readings[2]).some(f=>f.id==='ocr-uncertain')).toBe(true);
  });
  it('never erases known risk even if a spelling correction introduces a safer qualifier', () => {
    expect(overall(assessMenuDish('Vino sin alcohol', DEFAULT_PROFILE, { original: 'Vino sln alcohol' }))).toBe('avoid');
  });
  it('keeps new metadata compatible with old snapshots and rejects misalignment', () => {
    const entry = menuEntry(['Miel'],1);
    expect(validEntries([entry])).toBe(true);
    expect(validEntries([{...entry, menuReadings:[{uncertain:true}],menuReadUncertain:true}])).toBe(true);
    expect(validEntries([{...entry, menuReadings:[]}])).toBe(false);
  });
});
