import { describe, expect, it } from 'vitest';
import { parseAmount, parseUsdtProm, zinliLink, zinliQuote, zinliRate } from '../zinli.ts';

describe('zinliQuote', () => {
  it('en Bs cobra 10 % por debajo de $100 y 8 % desde $100', () => {
    expect(zinliQuote(50, 'bs', 950)).toEqual({ amount: 50, pct: 10, fee: 5, total: 55, totalBs: 52250 });
    expect(zinliQuote(99.99, 'bs', null)).toMatchObject({ pct: 10, fee: 10, total: 109.99, totalBs: null });
    expect(zinliQuote(100, 'bs', 950)).toMatchObject({ pct: 8, total: 108, totalBs: 102600 });
  });
  it('en divisa o USDT cobra 5 % desde $20', () => {
    expect(zinliQuote(20, 'usd', 950)).toEqual({ amount: 20, pct: 5, fee: 1, total: 21, totalBs: null });
    expect(zinliQuote(19.99, 'usd', 950)).toBeNull();
  });
  it('lee montos con coma o punto y rechaza lo que no sirve', () => {
    expect(parseAmount('25,5')).toBe(25.5);
    expect(parseAmount(' 100 ')).toBe(100);
    for (const s of ['', '0', '-5', 'abc', '1.000,50', '99999']) expect(parseAmount(s)).toBeNull();
  });
  it('no usa un precio USDT viejo', () => {
    const at = '2026-12-31T16:00:00Z';
    expect(zinliRate({ usdt_prom: 1120.87, usdt_prom_at: at }, Date.parse('2027-01-02T15:00:00Z'))).toBe(1120.87);
    expect(zinliRate({ usdt_prom: 1120.87, usdt_prom_at: at }, Date.parse('2027-01-02T17:00:00Z'))).toBeNull();
    expect(zinliRate(null)).toBeNull();
  });
  it('toma el más alto entre compra y venta y descarta respuestas raras', () => {
    const body = (sellAverage: unknown, buyAverage: unknown) => ({ data: { getBinanceP2PAverages: { sellAverage, buyAverage } } });
    expect(parseUsdtProm(body(1120.56, 1121.17), 1100)?.value).toBe(1121.17);
    expect(parseUsdtProm(body(1121.17, 1120.56), null)?.value).toBe(1121.17);
    expect(parseUsdtProm({ data: { getBinanceP2PAverages: { sellAverage: 1120, buyAverage: 1120, effectiveFrom: Date.parse('2026-12-31T16:00:00Z') } } }, null)?.note).toMatch(/^Tasa actualizada: 31\/12\/2026, 12:00/);
    expect(parseUsdtProm(body(9, 9), 1100)).toBeNull();
    expect(parseUsdtProm(body(0, 1121), null)).toBeNull();
    expect(parseUsdtProm({ errors: [] }, 1100)).toBeNull();
    expect(parseUsdtProm(null, 1100)).toBeNull();
  });
  it('el mensaje lleva la tasa usada solo si paga en bolívares', () => {
    const tasa = { value: 1120.87, note: 'Tasa actualizada: 31/12/2026, 12:00 p. m.' };
    expect(decodeURIComponent(zinliLink(zinliQuote(50, 'bs', tasa.value)!, 'bs', tasa))).toContain('Tasa usada: Bs. 1.120,87 por dólar. Tasa actualizada: 31/12/2026');
    expect(decodeURIComponent(zinliLink(zinliQuote(50, 'usd', tasa.value)!, 'usd', tasa))).not.toContain('Tasa usada');
  });
  it('el mensaje lleva el cálculo', () => {
    const t = decodeURIComponent(zinliLink(zinliQuote(50, 'bs', 950)!, 'bs'));
    expect(t).toContain('Monto a recargar: $50.00');
    expect(t).toContain('Total a pagar: $55.00 (Bs. 52.250,00)');
  });
});
