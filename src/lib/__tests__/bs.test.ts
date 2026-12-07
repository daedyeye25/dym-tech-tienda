import { describe, expect, it } from 'vitest';
import { bs, toBs } from '../format.ts';

describe('precio en bolívares', () => {
  it('tasa BCV × precio transferencia', () => {
    expect(toBs(179.33, 930.0032)).toBe(166777.47); // 166.777,4738…
    expect(toBs(null, 930)).toBeNull();
    expect(toBs(10, null)).toBeNull();
  });
  it('formato venezolano', () => {
    expect(bs(166777.48)).toBe('Bs. 166.777,48');
  });
});

import { fillAvisos } from '../format';
describe('mensajes de la barra con la tasa', () => {
  it('cambia {tasa} por la tasa del día', () => {
    expect(fillAvisos(['💱 Tasa BCV del día: {tasa}', 'Hola'], 930)[0]).toBe('💱 Tasa BCV del día: Bs. 930,00');
  });
  it('sin tasa, oculta solo ese mensaje', () => {
    expect(fillAvisos(['💱 {tasa}', 'Hola'], null)).toEqual(['Hola']);
  });
});
