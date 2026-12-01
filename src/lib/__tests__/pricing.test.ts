import { describe, expect, it } from 'vitest';
import { applyRatePricing } from '../pricing.ts';

describe('precio transferencia de teléfonos', () => {
  const list = [
    { code: '13008', category: 'Teléfonos', price_max: 179.33, price_offer: 115.86 },
    { code: '06049', category: 'Cables y Cargadores', price_max: 3.5, price_offer: 3 },
  ];
  it('teléfonos usan el precio Krece; el resto, el del Excel', () => {
    const out = applyRatePricing(list, { usdt: 1010, bcv: 880.12 });
    expect(out[0].price_max).toBe(133);
    expect(out[1].price_max).toBe(3.5);
  });
  it('sin tasas se queda el precio del Excel', () => {
    expect(applyRatePricing(list, { usdt: null, bcv: 880.12 })[0].price_max).toBe(179.33);
    expect(applyRatePricing(list, null)[0].price_max).toBe(179.33);
  });
});
