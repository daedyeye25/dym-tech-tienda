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

/** Bolívares con formato venezolano: Bs. 166.776,57 */
export const bs = (n: number): string =>
  `Bs. ${n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Precio en Bs = tasa BCV × precio transferencia (redondeado al céntimo). */
export const toBs = (usdPrice: number | null | undefined, tasa: number | null | undefined): number | null =>
  usdPrice == null || !tasa || !(Number(usdPrice) > 0) ? null : Math.round(Number(usdPrice) * tasa * 100) / 100;

/** Mensajes de la barra superior: {tasa} se cambia por la tasa BCV del día; sin tasa, ese mensaje no se muestra. */
export const TASA_TAG = '{tasa}';
export function fillAvisos(avisos: string[], tasaBcv: number | null | undefined): string[] {
  return avisos
    .map((a) => (a.includes(TASA_TAG) ? (tasaBcv ? a.split(TASA_TAG).join(bs(tasaBcv)) : '') : a))
    .filter(Boolean);
}
