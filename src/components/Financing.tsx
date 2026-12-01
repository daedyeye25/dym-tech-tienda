import type { ProductListItem } from '../lib/types';

/** Etiquetas de financiamiento: solo se muestran si el admin las activó en el producto. */
export default function Financing({ p, large = false }: { p: Pick<ProductListItem, 'krece' | 'cashea'>; large?: boolean }) {
  if (!p.krece && !p.cashea) return null;
  return (
    <div className={`financia${large ? ' financia-grande' : ''}`} aria-label="Formas de financiamiento">
      {large && <span className="small muted">Cómpralo a cuotas con</span>}
      {p.krece && <span className="chip-financia chip-krece">Krece</span>}
      {p.cashea && <span className="chip-financia chip-cashea">Cashea</span>}
    </div>
  );
}
