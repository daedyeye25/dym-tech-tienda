import { describe, expect, it } from 'vitest';
import { initialOptions, krecePlan } from '../krece.ts';

describe('Krece', () => {
  it('ofrece inicial de 30 % a 50 % de 5 en 5', () => {
    expect(initialOptions()).toEqual([30, 35, 40, 45, 50]);
  });
  it('redondea la inicial hacia arriba y divide el resto en cuotas', () => {
    expect(krecePlan(199.99, 30, 4)).toEqual({ pct: 30, initial: 60, installments: 4, installment: 35 });
    expect(krecePlan(250, 40, 6)).toEqual({ pct: 40, initial: 100, installments: 6, installment: 25 });
    expect(krecePlan(185, 35, 6)).toEqual({ pct: 35, initial: 65, installments: 6, installment: 20 });
    expect(krecePlan(100, 30, 6).installment).toBe(11.67);
  });
});
