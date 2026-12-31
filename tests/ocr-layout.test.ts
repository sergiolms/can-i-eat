import { describe, it, expect } from 'vitest';
import { orderOcrLines, needsFallback, type OcrLine } from '../src/features/menu/ocr/layout';
const line = (text: string, x: number, y: number, w = 100, score = 0.96): OcrLine => ({
  text,
  score,
  poly: [
    [x, y],
    [x + w, y],
    [x + w, y + 15],
    [x, y + 15],
  ],
});
describe('orden y calidad OCR local', () => {
  it('lee una carta a dos columnas sin intercalar los platos', () => {
    const header = line('CARTA DE TEMPORADA', 100, 20, 800);
    const a = [
      line('Jamón serrano', 40, 100, 270),
      line('Pollo asado', 40, 170, 235),
      line('Queso fresco', 40, 240, 240),
    ];
    const b = [
      line('Atún rojo', 570, 110, 220),
      line('Merluza', 570, 180, 210),
      line('Tortilla', 570, 250, 180),
    ];
    expect(orderOcrLines([b[1], a[2], header, b[0], a[0], b[2], a[1]], 1000)).toBe(
      [header, ...a, ...b].map((l) => l.text).join('\n')
    );
  });
  it('no interpreta precios como columna de platos', () => {
    const entries = [
      line('Pollo asado', 40, 100, 270),
      line('Pescado', 40, 170, 235),
      line('Tortilla', 40, 240, 240),
      line('10 €', 800, 100),
      line('13 €', 800, 170),
      line('8 €', 800, 240),
    ];
    expect(orderOcrLines(entries, 1000)).toBe('Pollo asado\n10 €\nPescado\n13 €\nTortilla\n8 €');
  });
  it('une fragmentos cercanos de una preparación que el detector separa', () => {
    expect(
      orderOcrLines(
        [
          line('Queso sin', 40, 100, 100),
          line('pasteurizar', 151, 100, 150),
          line('Pollo asado', 40, 170, 235),
        ],
        1000
      )
    ).toBe('Queso sin pasteurizar\nPollo asado');
  });
  it('conserva texto incluso poco fiable, pero pide una segunda lectura', () => {
    const entries = [
      line('Atún rojo', 40, 100, 270, 0.4),
      line('Queso fresco', 40, 170, 235, 0.95),
    ];
    expect(orderOcrLines(entries, 1000)).toContain('Atún rojo');
    expect(needsFallback(entries, 2)).toBe(true);
    expect(needsFallback([line('Jamón serrano', 40, 100)], 3)).toBe(true);
    expect(needsFallback([line('Jamón serrano', 40, 100)], 1)).toBe(false);
    expect(needsFallback([], 0)).toBe(true);
  });
});
