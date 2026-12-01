import { RATE_PRICED_CATEGORIES } from '../config';
import { fold } from './format';
import { financedPrice } from './krece';
import { fetchRates, type Rates } from './rates';

const CATS = new Set(RATE_PRICED_CATEGORIES.map(fold));

export const usesRatePrice = (category: string | undefined) => !!category && CATS.has(fold(category));

/** Para teléfonos: precio transferencia = precio Krece. El resto queda como en el Excel. */
export function applyRatePricing<T extends { category?: string; price_max: number | null; price_offer: number | null }>(list: T[], rates: Rates | null): T[] {
  if (!rates) return list;
  return list.map((p) => {
    if (!usesRatePrice(p.category)) return p;
    const price = financedPrice(p.price_offer, rates.usdt, rates.bcv);
    return price ? { ...p, price_max: price } : p;
  });
}

/** Tasas sin romper la tienda si fallan (se usa el precio del Excel). */
export const ratesOrNull = () => fetchRates().catch(() => null);
