// Cálculo de utilidad para el panel (solo admin). El costo viene de la tabla
// privada product_costs; nunca se guarda en el navegador ni en la tienda.

export interface ProfitInput {
  stock: number;
  price_max: number | null; // precio transferencia
  price_offer: number | null; // precio divisa / USDT
  cost: number | null;
}

export interface Profit {
  cost: number | null;
  /** Utilidad por unidad con precio de transferencia. */
  profit: number | null;
  /** Margen sobre el precio de transferencia (utilidad ÷ precio × 100). */
  margin: number | null;
  /** Utilidad por unidad con precio divisa/USDT. */
  profitOffer: number | null;
  marginOffer: number | null;
  /** Unidades en existencia (negativos cuentan como 0). */
  units: number;
  /** Costo en cero en el Excel: casi seguro es un error y hay que corregirlo. */
  zeroCost: boolean;
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const valid = (n: number | null | undefined): n is number => n !== null && n !== undefined && Number.isFinite(Number(n));

export function profitOf(p: ProfitInput): Profit {
  const cost = valid(p.cost) ? Number(p.cost) : null;
  const price = valid(p.price_max) && Number(p.price_max) > 0 ? Number(p.price_max) : null;
  const offer = valid(p.price_offer) && Number(p.price_offer) > 0 ? Number(p.price_offer) : null;
  const profit = cost !== null && price !== null ? r2(price - cost) : null;
  const profitOffer = cost !== null && offer !== null ? r2(offer - cost) : null;
  return {
    cost,
    profit,
    margin: profit !== null && price ? Math.round(((price - cost!) / price) * 1000) / 10 : null,
    profitOffer,
    marginOffer: profitOffer !== null && offer ? Math.round(((offer - cost!) / offer) * 1000) / 10 : null,
    units: Math.max(0, Math.floor(Number(p.stock) || 0)),
    zeroCost: cost === 0,
  };
}

export interface ProfitTotals {
  withCost: number;
  /** Valor del inventario a costo (solo unidades en existencia). */
  stockCost: number;
  /** Valor del inventario a precio de transferencia. */
  stockPrice: number;
  /** Utilidad si se vende todo el inventario a precio de transferencia. */
  stockProfit: number;
  stockProfitOffer: number;
  /** Margen del inventario (utilidad ÷ valor a precio). */
  stockMargin: number | null;
  /** Promedio simple del margen de los productos con costo y precio (sin los de costo en cero). */
  avgMargin: number | null;
  losses: number;
  /** Productos con costo en cero (alerta para corregir en el sistema). */
  zeroCost: number;
}

export function totalsOf(list: Profit[]): ProfitTotals {
  let withCost = 0, stockCost = 0, stockPrice = 0, stockProfit = 0, stockProfitOffer = 0, marginSum = 0, marginN = 0, losses = 0, zeroCost = 0;
  for (const p of list) {
    if (p.cost === null) continue;
    withCost++;
    if (p.zeroCost) zeroCost++;
    if (p.margin !== null && !p.zeroCost) {
      marginSum += p.margin;
      marginN++;
    }
    if (p.profit !== null && p.profit < 0) losses++;
    if (p.units > 0) {
      stockCost += p.cost * p.units;
      if (p.profit !== null) {
        stockPrice += (p.profit + p.cost) * p.units;
        stockProfit += p.profit * p.units;
      }
      if (p.profitOffer !== null) stockProfitOffer += p.profitOffer * p.units;
    }
  }
  return {
    withCost,
    stockCost: r2(stockCost),
    stockPrice: r2(stockPrice),
    stockProfit: r2(stockProfit),
    stockProfitOffer: r2(stockProfitOffer),
    stockMargin: stockPrice > 0 ? Math.round((stockProfit / stockPrice) * 1000) / 10 : null,
    avgMargin: marginN ? Math.round((marginSum / marginN) * 10) / 10 : null,
    losses,
    zeroCost,
  };
}
