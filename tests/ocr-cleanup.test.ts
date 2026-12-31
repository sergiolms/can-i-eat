import {describe,it,expect} from 'vitest';
import {cleanOcrText,suggestOcrCorrections,applyOcrCorrections} from '../src/features/menu/ocr-cleanup';
describe('OCR review',()=>{
 it('normalizes whitespace without deleting ingredients or negations',()=>{
  expect(cleanOcrText('  Pollo   asado\r\n\n  sin vino\t ni huevo\u00a0crudo  ')).toBe('Pollo asado\nsin vino ni huevo crudo');
 });
 it('offers typical OCR substitutions and accents without changing the source',()=>{
  const text='Jam0n serran0\nP0llo asado\nSalm0n ahumdao';
  const suggestions=suggestOcrCorrections(text);
  expect(suggestions).toEqual(expect.arrayContaining([expect.objectContaining({from:'Jam0n',to:'Jamón',likely:true}),expect.objectContaining({from:'serran0',to:'serrano'}),expect.objectContaining({from:'P0llo',to:'Pollo'})]));
  expect(applyOcrCorrections(text,suggestions.filter(s=>s.likely))).toContain('Jamón serrano\nPollo asado');
  expect(text).toContain('Jam0n');
 });
 it('only applies explicitly chosen tokens, preserving risk qualifiers',()=>{
  const text='ques0 crudo sin vino / ques0 pasteurizado';
  const corrections=suggestOcrCorrections(text);
  const c=corrections.find(x=>x.from==='ques0');
  expect(c?.count).toBe(2);
  expect(applyOcrCorrections(text,[c!])).toBe('queso crudo sin vino / queso pasteurizado');
  expect(suggestOcrCorrections('sin vino, crudo, cocido, pasteurizado, ahumado, curado')).toEqual([]);
 });
 it('retains the original when no changes are selected',()=>{
  const text='T0mate CRU0O, 12,50 €';
  expect(applyOcrCorrections(text,[])).toBe(text);
 });
});
describe('context and human review',()=>{
 it('uses nearby food names to suggest a repair without auto-rewriting food',()=>{
  const text='Jamán serrano';
  const suggestions=suggestOcrCorrections(text);
  expect(suggestions).toEqual(expect.arrayContaining([expect.objectContaining({from:'Jamán',to:'Jamón',likely:false})]));
  expect(applyOcrCorrections(text,[])).toBe(text);
 });
});
