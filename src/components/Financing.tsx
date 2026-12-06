import BrandLogo from './BrandLogo';
import { activeFinancing, useRates } from '../lib/rates';
import type { ProductListItem } from '../lib/types';

/** Etiquetas de financiamiento: solo si el producto las tiene marcadas y están encendidas en la tienda. */
export default function Financing({ p, large = false }: { p: Pick<ProductListItem, 'krece' | 'cashea'>; large?: boolean }) {
  const f = activeFinancing(p, useRates());
  if (!f.krece && !f.cashea) return null;
  return (
    <div className={`financia${large ? ' financia-grande' : ''}`} aria-label="Formas de financiamiento">
      {large && <span className="small muted">Cómpralo a cuotas con</span>}
      {f.krece && <span className="chip-financia chip-krece"><BrandLogo brand="krece" />Krece</span>}
      {f.cashea && <span className="chip-financia chip-cashea"><BrandLogo brand="cashea" />Cashea</span>}
    </div>
  );
}
