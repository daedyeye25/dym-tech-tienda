import { STORE, ZINLI } from '../config';
import { bs, toBs, usd } from './format';
import type { Rates } from './rates';

export type ZinliPay = 'bs' | 'usd';

export interface ZinliQuote {
  amount: number; // lo que recibe en Zinli
  pct: number;
  fee: number;
  total: number; // en dólares
  totalBs: number | null; // solo si paga en Bs y hay tasa
}

/** Promedio USDT vigente; null si falta o si lleva demasiado sin actualizarse. */
export function zinliRate(r: Pick<Rates, 'usdt_prom' | 'usdt_prom_at'> | null, now = Date.now()): number | null {
  if (!r?.usdt_prom || !r.usdt_prom_at) return null;
  return now - Date.parse(r.usdt_prom_at) <= ZINLI.rateMaxHours * 3600_000 ? r.usdt_prom : null;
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
export function zinliLink(q: ZinliQuote, pay: ZinliPay): string {
  const text = [
    '¡Hola DYM TECH! 😊 Quiero hacer una *recarga Zinli*:',
    `💰 Monto a recargar: ${usd(q.amount)}`,
    `💳 Pago en: ${pay === 'bs' ? 'Bolívares' : 'Divisa / USDT'}`,
    `➕ Comisión ${q.pct}%: ${usd(q.fee)}`,
    `🧾 Total a pagar: ${usd(q.total)}${q.totalBs ? ` (${bs(q.totalBs)})` : ''}`,
  ].join('\n');
  return `https://api.whatsapp.com/send?phone=${STORE.whatsapp}&text=${encodeURIComponent(text)}`;
}
