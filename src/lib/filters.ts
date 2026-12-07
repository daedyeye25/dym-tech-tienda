/** Filtros del catálogo: marca y precio. */

interface Brandable { name: string; brand?: string | null }

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim().replace(/\s+/g, ' ');

/** Marcas escritas en el panel, sin importar mayúsculas (Microdrive = MICRODRIVE). */
export function knownBrands(list: Brandable[]): string[] {
  return [...new Set(list.map((p) => fold(p.brand ?? '')).filter(Boolean))].sort((a, b) => b.length - a.length);
}

/** Marca del producto: la del panel o, si está vacía, una marca conocida que aparezca como palabra en el nombre. */
export function brandOf(p: Brandable, known: string[]): string {
  const own = fold(p.brand ?? '');
  if (own) return own;
  const name = ` ${fold(p.name).replace(/[^A-Z0-9]+/g, ' ')} `;
  return known.find((b) => name.includes(` ${b.replace(/[^A-Z0-9]+/g, ' ').trim()} `)) ?? '';
}

/** Cuántos productos hay por marca (las sin marca no salen), de más a menos. */
export function brandCounts(list: Brandable[], known: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const p of list) {
    const b = brandOf(p, known);
    if (b) m.set(b, (m.get(b) ?? 0) + 1);
  }
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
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
