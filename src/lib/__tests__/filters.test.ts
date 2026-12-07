import { describe, expect, it } from 'vitest';
import { brandCounts, brandOf, inPriceRange, knownBrands, parsePrice } from '../filters';

const list = [
  { name: 'MEMORIA SD 32GB', brand: 'Microdrive' },
  { name: 'PENDRIVE 64GB', brand: 'MICRODRIVE ' },
  { name: 'HONOR X6E (4/256)', brand: '' },
  { name: 'HONOR PLAY 10', brand: 'HONOR' },
  { name: 'PENDRIVE MICRODRIVE 16GB', brand: null },
  { name: 'FORRO TRANSPARENTE', brand: '' },
  { name: 'CARGADOR HONORABLE', brand: '' },
];

describe('marcas', () => {
  const known = knownBrands(list);
  it('une mayúsculas y espacios', () => expect(known.sort()).toEqual(['HONOR', 'MICRODRIVE']));
  it('deduce la marca del nombre cuando está vacía, solo como palabra completa', () => {
    expect(brandOf(list[2], known)).toBe('HONOR');
    expect(brandOf(list[4], known)).toBe('MICRODRIVE');
    expect(brandOf(list[5], known)).toBe('');
    expect(brandOf(list[6], known)).toBe('');
  });
  it('cuenta por marca', () => expect(brandCounts(list, known)).toEqual([['MICRODRIVE', 3], ['HONOR', 2]]));
});

describe('precio', () => {
  const p = { price_max: 20, price_offer: 18 };
  it('filtra por el precio de transferencia', () => {
    expect(inPriceRange(p, 20, 20)).toBe(true);
    expect(inPriceRange(p, 19, null)).toBe(true);
    expect(inPriceRange(p, null, 19)).toBe(false);
    expect(inPriceRange({ price_max: null, price_offer: null }, 1, null)).toBe(false);
  });
  it('lee montos', () => {
    expect(parsePrice('12,5')).toBe(12.5);
    expect(parsePrice('')).toBeNull();
    expect(parsePrice('abc')).toBeNull();
  });
});
