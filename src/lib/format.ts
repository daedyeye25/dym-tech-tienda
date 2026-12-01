export const usd = (n: number | null | undefined): string =>
  n === null || n === undefined ? '—' : `$${Number(n).toFixed(2)}`;

export const isSoldOut = (stock: number) => !(Number(stock) >= 1);

/** Unidades que se pueden pedir (enteras). */
export const maxUnits = (stock: number) => Math.max(0, Math.floor(Number(stock)));

export function stockLabel(stock: number): string {
  const n = maxUnits(stock);
  if (n <= 0) return 'Agotado';
  return n === 1 ? 'Queda 1 unidad' : `Quedan ${n} unidades`;
}

/** Para buscar sin importar acentos ni mayúsculas. */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
