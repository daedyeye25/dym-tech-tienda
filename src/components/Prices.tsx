import { PRICE_LABEL } from '../config';
import { usd } from '../lib/format';

/** Siempre muestra ambos precios en USD: primero transferencia, luego efectivo / USDT. */
export default function Prices({ max, offer }: { max: number | null; offer: number | null }) {
  if (max === null && offer === null) return <p className="muted small">Precio a consultar</p>;
  return (
    <div className="precios">
      <div className="precio">
        <span className="precio-label">{PRICE_LABEL.max}</span>
        <span className="precio-valor">{usd(max ?? offer)}</span>
      </div>
      <div className="precio precio-oferta">
        <span className="precio-label">{PRICE_LABEL.offer}</span>
        <span className="precio-valor">{usd(offer ?? max)}</span>
      </div>
    </div>
  );
}
