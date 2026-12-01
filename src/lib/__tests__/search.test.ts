import { describe, expect, it } from 'vitest';
import { matches, parseQuery } from '../search.ts';

const honor = { code: '13001', name: 'HONOR X6B 128GB', brand: '', category: 'Teléfonos' };
const forro = { code: '02001', name: 'FORRO SILICONE IPHONE 13', brand: '', category: 'Forros' };

describe('búsqueda', () => {
  it('encuentra por categoría, sinónimo y plural', () => {
    for (const q of ['telefono', 'teléfonos', 'celular', 'celulares', 'honor', 'celular honor']) {
      expect(matches(honor, parseQuery(q))).toBe(true);
    }
    expect(matches(forro, parseQuery('celular'))).toBe(false);
    expect(matches(forro, parseQuery('funda iphone'))).toBe(true);
  });
});
