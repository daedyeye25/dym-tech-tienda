import { describe, expect, it } from 'vitest';
import { buildMenu, inCategory, sortByVisits } from '../categories.ts';

const menu = ['Teléfonos', 'Audífonos', 'Cables', 'Forros'];

describe('sortByVisits', () => {
  it('pone las fijas en su orden, luego la más visitada y al final las que no tienen visitas', () => {
    expect(sortByVisits(menu, ['Forros', 'Cables'], ['Teléfonos'])).toEqual(['Teléfonos', 'Forros', 'Cables', 'Audífonos']);
    expect(sortByVisits(menu, ['Forros', 'Cables'], ['Audífonos', 'Borrada', 'Teléfonos'])).toEqual(['Audífonos', 'Teléfonos', 'Forros', 'Cables']);
  });
  it('sin datos usa el orden alfabético, e ignora categorías que ya no existen', () => {
    expect(sortByVisits(menu, [])).toEqual(['Audífonos', 'Cables', 'Forros', 'Teléfonos']);
    expect(sortByVisits(menu, ['Vieja', 'Forros'])).toEqual(['Forros', 'Audífonos', 'Cables', 'Teléfonos']);
  });
});

describe('buildMenu', () => {
  const parents = new Map([['Forros', 'Accesorios'], ['Cables', 'Accesorios'], ['Sin productos', 'Otra']]);
  it('agrupa las subcategorías bajo una principal nueva y omite las vacías', () => {
    expect(buildMenu(menu, parents, ['Accesorios', 'Forros'], ['Teléfonos'])).toEqual([
      { name: 'Teléfonos', subs: [] },
      { name: 'Accesorios', subs: ['Forros', 'Cables'] },
      { name: 'Audífonos', subs: [] },
    ]);
  });
  it('la principal también puede ser una categoría con productos', () => {
    expect(buildMenu(menu, new Map([['Forros', 'Teléfonos']]), ['Teléfonos'])[0]).toEqual({ name: 'Teléfonos', subs: ['Forros'] });
  });
  it('la principal incluye los productos de sus subcategorías', () => {
    expect(inCategory('Forros', 'Accesorios', parents)).toBe(true);
    expect(inCategory('Forros', 'Forros', parents)).toBe(true);
    expect(inCategory('Audífonos', 'Accesorios', parents)).toBe(false);
  });
});
