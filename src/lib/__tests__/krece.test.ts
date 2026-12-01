import { describe, expect, it } from 'vitest';
import { initialOptions, krecePlan } from '../krece.ts';

describe('Krece', () => {
  it('ofrece inicial de 30 % a 50 % de 5 en 5', () => {
    expect(initialOptions()).toEqual([30, 35, 40, 45, 50]);
  });
  it('6 cuotas: el resto se divide entre 4', () => {
    expect(krecePlan(250, 40, 6)).toEqual({ pct: 40, initial: 100, installments: 6, installment: 37.5, total: 325 });
    expect(krecePlan(199.99, 30, 6)).toEqual({ pct: 30, initial: 60, installments: 6, installment: 35, total: 270 });
  });
  it('3 cuotas: el resto se divide entre 2,5', () => {
    expect(krecePlan(250, 40, 3)).toEqual({ pct: 40, initial: 100, installments: 3, installment: 60, total: 280 });
    expect(krecePlan(185, 35, 3)).toEqual({ pct: 35, initial: 65, installments: 3, installment: 48, total: 209 });
  });
});
