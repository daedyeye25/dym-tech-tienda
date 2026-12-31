import { STORE, ZINLI } from '../config';
import { bs, toBs, usd } from './format';
import { fetchRates, type Rates } from './rates';

export type ZinliPay = 'bs' | 'usd';

export interface ZinliQuote {
  amount: number; // lo que recibe en Zinli
  pct: number;
  fee: number;
  total: number; // en dólares
  totalBs: number | null; // solo si paga en Bs y hay tasa
}

/** Precio USDT guardado y vigente; null si falta o si lleva demasiado sin actualizarse. */
export function zinliRate(r: Pick<Rates, 'usdt_prom' | 'usdt_prom_at'> | null, now = Date.now()): number | null {
  if (!r?.usdt_prom || !r.usdt_prom_at) return null;
  return now - Date.parse(r.usdt_prom_at) <= ZINLI.rateMaxHours * 3600_000 ? r.usdt_prom : null;
}

export interface ZinliRate {
  value: number;
  note: string; // de cuándo es, para el cliente
}

/** "31/12/2026, 12:00 p. m." en hora de Venezuela. */
export const rateTime = (at: number | string) =>
  new Date(at).toLocaleString('es-VE', { timeZone: 'America/Caracas', day: '2-digit', month: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

/** El precio más alto entre compra y venta de la respuesta de alcambio.app; null si no sirve o si se aleja más de ±50 % del guardado. */
export function parseUsdtProm(body: unknown, saved: number | null): ZinliRate | null {
  const a = (body as { data?: { getBinanceP2PAverages?: { sellAverage?: unknown; buyAverage?: unknown; effectiveFrom?: unknown } } } | null)?.data?.getBinanceP2PAverages;
  if (typeof a?.sellAverage !== 'number' || typeof a.buyAverage !== 'number' || !(a.sellAverage > 0) || !(a.buyAverage > 0)) return null;
  const v = Math.round(Math.max(a.sellAverage, a.buyAverage) * 100) / 100;
  return saved && (v > saved * 1.5 || v < saved * 0.5) ? null : { value: v, note: typeof a.effectiveFrom === 'number' ? `Tasa actualizada: ${rateTime(a.effectiveFrom)}` : `Tasa consultada: ${rateTime(Date.now())}` };
}

/** Tasa del momento: la consulta en alcambio.app y, si no responde a tiempo, usa la última guardada por la base de datos. */
export async function fetchZinliRate(): Promise<ZinliRate | null> {
  const [body, rates] = await Promise.all([
    fetch(ZINLI.rateUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"query":"{getBinanceP2PAverages{sellAverage buyAverage effectiveFrom}}"}',
      signal: AbortSignal.timeout(ZINLI.rateWaitMs),
    }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetchRates().catch(() => null),
  ]);
  const live = parseUsdtProm(body, rates?.usdt_prom ?? null);
  if (live) return live;
  const saved = zinliRate(rates);
  return saved && rates?.usdt_prom_at ? { value: saved, note: `Tasa consultada: ${rateTime(rates.usdt_prom_at)}` } : null;
}

/** Monto escrito por el cliente: acepta coma o punto. null si no es válido. */
export function parseAmount(s: string): number | null {
  const t = s.trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n <= ZINLI.max ? n : null;
}

export const zinliPct = (amount: number, pay: ZinliPay) =>
  pay === 'usd' ? ZINLI.usd.pct : amount >= 100 ? ZINLI.bs.pctFrom100 : ZINLI.bs.pct;

/** Cuánto paga el cliente. null si paga en divisa o USDT y no llega al mínimo. */
export function zinliQuote(amount: number, pay: ZinliPay, rate: number | null | undefined): ZinliQuote | null {
  if (pay === 'usd' && amount < ZINLI.usd.min) return null;
  const pct = zinliPct(amount, pay);
  const fee = Math.round(amount * pct) / 100;
  const total = Math.round((amount + fee) * 100) / 100;
  return { amount, pct, fee, total, totalBs: pay === 'bs' ? toBs(total, rate) : null };
}

/** WhatsApp de la tienda con la recarga ya calculada. */
export function zinliLink(q: ZinliQuote, pay: ZinliPay, tasa?: ZinliRate | null): string {
  const text = [
    '¡Hola DYM TECH! 😊 Quiero hacer una *recarga Zinli*:',
    `💰 Monto a recargar: ${usd(q.amount)}`,
    `💳 Pago en: ${pay === 'bs' ? 'Bolívares' : 'Divisa / USDT'}`,
    `➕ Comisión ${q.pct}%: ${usd(q.fee)}`,
    `🧾 Total a pagar: ${usd(q.total)}${q.totalBs ? ` (${bs(q.totalBs)})` : ''}`,
    ...(q.totalBs && tasa ? [`📊 Tasa usada: ${bs(tasa.value)} por dólar. ${tasa.note}`] : []),
  ].join('\n');
  return `https://api.whatsapp.com/send?phone=${STORE.whatsapp}&text=${encodeURIComponent(text)}`;
}
