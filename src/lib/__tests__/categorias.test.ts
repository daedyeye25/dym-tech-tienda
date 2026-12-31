import { describe, expect, it } from 'vitest';
import { sortByVisits } from '../useCatalog.ts';

describe('sortByVisits', () => {
  const menu = ['Teléfonos', 'Audífonos', 'Cables', 'Forros'];
  it('deja Teléfonos primero, luego la más visitada y al final las que no tienen visitas', () => {
    expect(sortByVisits(menu, ['Forros', 'Cables'])).toEqual(['Teléfonos', 'Forros', 'Cables', 'Audífonos']);
  });
  it('sin datos conserva el orden de siempre, e ignora categorías que ya no existen', () => {
    expect(sortByVisits(menu, [])).toEqual(menu);
    expect(sortByVisits(menu, ['Vieja', 'Forros'])).toEqual(['Teléfonos', 'Forros', 'Audífonos', 'Cables']);
  });
});
