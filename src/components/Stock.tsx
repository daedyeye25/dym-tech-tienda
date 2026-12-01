import { maxUnits, stockLabel } from '../lib/format';

export default function Stock({ stock }: { stock: number }) {
  const n = maxUnits(stock);
  const cls = n <= 0 ? 'stock-agotado' : n <= 3 ? 'stock-bajo' : 'stock-ok';
  return <span className={`stock ${cls}`}>{stockLabel(stock)}</span>;
}
