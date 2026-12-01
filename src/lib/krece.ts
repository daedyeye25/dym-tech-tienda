import { KRECE } from '../config';

export interface KrecePlan {
  pct: number;
  initial: number; // inicial redondeada hacia arriba al dólar
  installments: number;
  installment: number; // cuota redondeada hacia arriba al centavo
}

/** Porcentajes de inicial disponibles: 30, 35, 40, 45, 50. */
export function initialOptions(): number[] {
  const out: number[] = [];
  for (let p = KRECE.minPct; p <= KRECE.maxPct; p += KRECE.stepPct) out.push(p);
  return out;
}

/** Inicial = % del precio de transferencia, hacia arriba. Cuota = (precio − inicial) ÷ número de cuotas. */
export function krecePlan(priceTransfer: number, pct: number, installments: number): KrecePlan {
  const price = Number(priceTransfer);
  // Se redondea a centavos antes de ceil para evitar errores de coma flotante (p. ej. 40 % de 250 = 100.00000000000001).
  const initial = Math.min(price, Math.ceil(Math.round(price * pct) / 100));
  const rest = Math.max(0, price - initial);
  const installment = Math.ceil(Math.round((rest / installments) * 1e6) / 1e4) / 100;
  return { pct, initial, installments, installment };
}
