import { KRECE } from '../config';

export interface KrecePlan {
  pct: number;
  initial: number; // inicial redondeada normal al dólar
  installments: number;
  installment: number; // cuota redondeada normal a 1 decimal
  total: number; // inicial + todas las cuotas
}

/** Porcentajes de inicial disponibles: 30, 35, 40, 45, 50. */
export function initialOptions(): number[] {
  const out: number[] = [];
  for (let p = KRECE.minPct; p <= KRECE.maxPct; p += KRECE.stepPct) out.push(p);
  return out;
}

/**
 * Precio base de Krece/Cashea: primero el precio efectivo/USDT se redondea hacia arriba al dólar,
 * luego × Precio USDT ÷ Precio BCV, y el resultado se redondea normal al dólar (133,12 -> 133; 133,50 -> 134).
 * null si faltan las tasas o el precio.
 */
export function financedPrice(priceOffer: number | null, usdt: number | null, bcv: number | null): number | null {
  if (priceOffer == null || !usdt || !bcv || !(Number(priceOffer) > 0)) return null;
  const cash = Math.ceil(Math.round(Number(priceOffer) * 100) / 100);
  return Math.round(Math.round(((cash * usdt) / bcv) * 1e4) / 1e4);
}

/** Redondeo normal a 1 decimal (23,25 -> 23,3). Se estabiliza antes para evitar errores de coma flotante. */
const round1 = (n: number) => Math.round(Math.round(n * 1e4) / 1e3) / 10;

/**
 * Inicial = % del precio Krece (ver financedPrice), redondeada normal al dólar.
 * Cuota = (precio − inicial) ÷ divisor del plan (6 cuotas ÷ 4, 3 cuotas ÷ 2,5).
 */
export function krecePlan(priceBase: number, pct: number, installments: number): KrecePlan {
  const plan = KRECE.plans.find((p) => p.installments === installments) ?? KRECE.plans[0];
  const price = Number(priceBase);
  // Se redondea a centavos antes para evitar errores de coma flotante (40 % de 250 = 100.00000000000001).
  const initial = Math.min(price, Math.round(Math.round(price * pct) / 100));
  const rest = Math.max(0, price - initial);
  const installment = round1(rest / plan.divisor);
  const total = Math.round((initial + installment * plan.installments) * 100) / 100;
  return { pct, initial, installments: plan.installments, installment, total };
}
