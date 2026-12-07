/** Filtros del catálogo: marca y precio. */

interface Brandable { brand?: string | null }

/** Valor del filtro para los productos sin marca. */
export const OTRAS = 'otras';
export const OTRAS_LABEL = 'Otras marcas';

/** "  Microdrive " -> "MICRODRIVE" (así no se repite la misma marca escrita distinto). */
export const normBrand = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim().replace(/\s+/g, ' ');

/** Marca del producto tal como la escribió el admin; sin marca -> "otras". */
export const brandOf = (p: Brandable) => normBrand(p.brand) || OTRAS;

/** Cuántos productos hay por marca, de más a menos; "Otras marcas" siempre al final. */
export function brandCounts(list: Brandable[]): [string, number][] {
  const m = new Map<string, number>();
  for (const p of list) {
    const b = brandOf(p);
    m.set(b, (m.get(b) ?? 0) + 1);
  }
  return [...m].sort((a, b) => Number(a[0] === OTRAS) - Number(b[0] === OTRAS) || b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
}

/** Precio con el que se filtra: el de transferencia (el primero que ve el cliente). */
export const filterPrice = (p: { price_max: number | null; price_offer: number | null }) => Number(p.price_max ?? p.price_offer ?? NaN);

export function inPriceRange(p: { price_max: number | null; price_offer: number | null }, min: number | null, max: number | null) {
  const v = filterPrice(p);
  if (min === null && max === null) return true;
  if (Number.isNaN(v)) return false;
  return (min === null || v >= min) && (max === null || v <= max);
}

/** "12.5" -> 12.5; vacío o inválido -> null. */
export const parsePrice = (s: string | null) => {
  if (!s) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : null;
};
