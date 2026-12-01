import { describe, expect, it } from 'vitest';
import { financedPrice, initialOptions, krecePlan } from '../krece.ts';

describe('Krece', () => {
  it('ofrece inicial de 30 % a 50 % de 5 en 5', () => {
    expect(initialOptions()).toEqual([30, 35, 40, 45, 50]);
  });
  it('6 cuotas: el resto se divide entre 4', () => {
    expect(krecePlan(250, 40, 6)).toEqual({ pct: 40, initial: 100, installments: 6, installment: 37.5, total: 325 });
    expect(krecePlan(199.99, 30, 6)).toEqual({ pct: 30, initial: 60, installments: 6, installment: 35, total: 270 });
  });
  it('la inicial se redondea normal al dólar', () => {
    expect(krecePlan(141, 35, 6).initial).toBe(49); // 49.35 -> 49
    expect(krecePlan(133, 30, 6).initial).toBe(40); // 39.90 -> 40
    expect(krecePlan(133, 45, 6).initial).toBe(60); // 59.85 -> 60
  });
  it('la cuota se redondea normal a 1 decimal', () => {
    expect(krecePlan(133, 30, 6)).toEqual({ pct: 30, initial: 40, installments: 6, installment: 23.3, total: 179.8 }); // 93 ÷ 4 = 23.25 -> 23.3
    expect(krecePlan(133, 30, 3).installment).toBe(37.2); // 93 ÷ 2,5 = 37.2
    expect(krecePlan(140, 30, 6).installment).toBe(24.5); // 98 ÷ 4 = 24.5
    expect(krecePlan(141, 35, 6).installment).toBe(23); // 92 ÷ 4 = 23
    expect(krecePlan(137, 30, 6).installment).toBe(24); // 96 ÷ 4 = 24
    expect(krecePlan(136, 30, 6).installment).toBe(23.8); // 95 ÷ 4 = 23.75 -> 23.8
    expect(krecePlan(186, 30, 3).installment).toBe(52); // 130 ÷ 2,5 = 52
  });
  it('3 cuotas: el resto se divide entre 2,5', () => {
    expect(krecePlan(250, 40, 3)).toEqual({ pct: 40, initial: 100, installments: 3, installment: 60, total: 280 });
    expect(krecePlan(185, 35, 3)).toEqual({ pct: 35, initial: 65, installments: 3, installment: 48, total: 209 });
  });
  it('precio Krece = efectivo (hacia arriba) × USDT ÷ BCV, redondeo normal al dólar', () => {
    expect(financedPrice(100, 60, 50)).toBe(120);
    expect(financedPrice(165.5, 58.4, 47.3)).toBe(205); // 166 × 58,4 ÷ 47,3 = 204.96… -> 205
    expect(financedPrice(100, 60.5, 50)).toBe(121); // 121.00
    expect(financedPrice(100, 50.25, 50)).toBe(101); // 100.50 -> 101
    expect(financedPrice(115.86, 1010, 880.12)).toBe(133); // 116 × 1010 ÷ 880,12 = 133.12… -> 133
    expect(financedPrice(100, 50, 50)).toBe(100);
    expect(financedPrice(100, null, 50)).toBeNull();
    expect(financedPrice(null, 60, 50)).toBeNull();
  });
});
