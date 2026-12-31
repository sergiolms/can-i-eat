import { describe, expect, it } from 'vitest';
import { isModuleLoadError } from '../src/shared/pwa/update';

describe('PWA module failures', () => {
  it.each([
    'Importing a module script failed.',
    'Failed to fetch dynamically imported module: https://example.test/ocr-a1234567.js',
    'error loading dynamically imported module',
    'Loading chunk 12 failed.',
    'Unable to preload CSS for /assets/style-a1234567.css',
  ])('recognizes %s', message => expect(isModuleLoadError(new TypeError(message))).toBe(true));
  it('does not hide ordinary OCR errors', () => expect(isModuleLoadError(Error('No se ha podido leer texto.'))).toBe(false));
});
