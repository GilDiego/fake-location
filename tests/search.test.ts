import { expect, test } from 'vitest';
import { search } from '../src/lib/search.ts';

const choices = [
  { code: 'DE', names: ['Alemania', 'Germany'] },
  { code: 'JP', names: ['Japón', 'Japan'] },
  { code: 'JM', names: ['Jamaica', 'Jamaica'] },
  { code: 'BD', names: ['Bangladés', 'Bangladesh'] },
];
const codes = (query: string) => search(choices, query).map(({ code }) => code);

test('finds a country by either name or its code, without accents', () => {
  expect(codes('japon')).toEqual(['JP']);
  expect(codes('GERM')).toEqual(['DE']);
  expect(codes('de')).toEqual(['DE', 'BD']);
  expect(codes('zzz')).toEqual([]);
  expect(codes('  ')).toHaveLength(4);
});
