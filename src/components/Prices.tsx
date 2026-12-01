import { PRICE_LABEL } from '../config';
import { bs, toBs, usd } from '../lib/format';
import { useRates } from '../lib/rates';

/** Siempre muestra ambos precios en USD: primero transferencia (con su equivalente en Bs), luego divisa / USDT. */
export default function Prices({ max, offer }: { max: number | null; offer: number | null }) {
  const rates = useRates();
  if (max === null && offer === null) return <p className="muted small">Precio a consultar</p>;
  const transfer = max ?? offer;
  const inBs = toBs(transfer, rates?.tasa_bcv);
  return (
    <div className="precios">
      <div className="precio">
        <span className="precio-label">{PRICE_LABEL.max}</span>
        <span className="precio-valor">{usd(transfer)}</span>
      </div>
      {inBs !== null && (
        <div className="precio precio-bs">
          <span className="precio-label">En Bs (tasa BCV)</span>
          <span className="precio-valor">{bs(inBs)}</span>
        </div>
      )}
      <div className="precio precio-oferta">
        <span className="precio-label">{PRICE_LABEL.offer}</span>
        <span className="precio-valor">{usd(offer ?? max)}</span>
      </div>
    </div>
  );
}
