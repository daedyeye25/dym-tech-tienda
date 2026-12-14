import { describe, expect, it } from 'vitest';
import { profitOf, totalsOf } from '../profit.ts';

describe('utilidad', () => {
  it('calcula utilidad y margen sobre el precio de transferencia y divisa', () => {
    const p = profitOf({ stock: 3, price_max: 10, price_offer: 8, cost: 6 });
    expect(p.profit).toBe(4);
    expect(p.margin).toBe(40);
    expect(p.profitOffer).toBe(2);
    expect(p.marginOffer).toBe(25);
    expect(p.units).toBe(3);
  });

  it('sin costo o sin precio no inventa números', () => {
    expect(profitOf({ stock: 1, price_max: 10, price_offer: 8, cost: null }).profit).toBeNull();
    const sinPrecio = profitOf({ stock: 1, price_max: null, price_offer: null, cost: 5 });
    expect(sinPrecio.profit).toBeNull();
    expect(sinPrecio.margin).toBeNull();
  });

  it('marca pérdidas y suma solo el inventario en existencia', () => {
    const list = [
      profitOf({ stock: 2, price_max: 10, price_offer: 9, cost: 6 }), // +4 c/u
      profitOf({ stock: -3, price_max: 5, price_offer: 5, cost: 6 }), // pérdida, sin stock
      profitOf({ stock: 1, price_max: 20, price_offer: 18, cost: null }), // sin costo
    ];
    const t = totalsOf(list);
    expect(t.withCost).toBe(2);
    expect(t.losses).toBe(1);
    expect(t.stockCost).toBe(12);
    expect(t.stockPrice).toBe(20);
    expect(t.stockProfit).toBe(8);
    expect(t.stockProfitOffer).toBe(6);
    expect(t.stockMargin).toBe(40);
    expect(t.avgMargin).toBe(10); // (40 + -20) / 2
    expect(t.zeroCost).toBe(0);
  });

  it('marca el costo en cero para corregirlo y no lo cuenta en el margen promedio', () => {
    const cero = profitOf({ stock: 1, price_max: 10, price_offer: 9, cost: 0 });
    expect(cero.zeroCost).toBe(true);
    const t = totalsOf([cero, profitOf({ stock: 1, price_max: 10, price_offer: 9, cost: 7 })]);
    expect(t.zeroCost).toBe(1);
    expect(t.avgMargin).toBe(30);
  });
});
