import { describe, expect, it } from 'vitest';
import { brandCounts, brandOf, inPriceRange, normBrand, OTRAS, parsePrice } from '../filters';

const list = [
  { brand: 'Microdrive' },
  { brand: 'MICRODRIVE ' },
  { brand: '' },
  { brand: 'HONOR' },
  { brand: null },
  { brand: 'honor' },
  { brand: 'microdrive' },
];

describe('marcas', () => {
  it('une mayúsculas, acentos y espacios', () => expect(normBrand('  Xiaomí  Redmi ')).toBe('XIAOMI REDMI'));
  it('sin marca va a Otras marcas', () => {
    expect(brandOf(list[2])).toBe(OTRAS);
    expect(brandOf(list[4])).toBe(OTRAS);
    expect(brandOf(list[0])).toBe('MICRODRIVE');
  });
  it('cuenta por marca y deja Otras marcas al final', () =>
    expect(brandCounts(list)).toEqual([['MICRODRIVE', 3], ['HONOR', 2], [OTRAS, 2]]));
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
