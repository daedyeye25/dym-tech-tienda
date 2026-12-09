import { useState } from 'react';
import { STORE } from '../config';
import { usd } from '../lib/format';
import { financedPrice } from '../lib/krece';
import { activeFinancing, type Rates } from '../lib/rates';
import type { Product } from '../lib/types';
import BrandLogo from './BrandLogo';
import CasheaCalculator from './CasheaCalculator';
import KreceCalculator from './KreceCalculator';

type Choice = 'krece' | 'cashea' | null;

/** Botones "Quiero pagar con Krece / Cashea". La simulación solo aparece al elegir uno. */
export default function FinancingPicker({ p, rates, soldOut }: { p: Product; rates: Rates | null; soldOut: boolean }) {
  const [choice, setChoice] = useState<Choice>(null);
  const f = activeFinancing(p, rates);
  if ((!f.krece && !f.cashea) || soldOut) return null;
  const base = rates ? financedPrice(p.price_offer, rates.usdt, rates.bcv) : null;
  const toggle = (c: Exclude<Choice, null>) => setChoice((cur) => (cur === c ? null : c));

  const casheaText = `Hola DYM TECH 👋 Quiero comprar con *Cashea*:\n📱 ${p.name} (Cód. ${p.code})${base ? `\n💵 Precio: ${usd(base)}` : ''}`;
  const casheaLink = `https://api.whatsapp.com/send?phone=${STORE.whatsapp}&text=${encodeURIComponent(casheaText)}`;

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="financia financia-grande" role="group" aria-label="Pagar a cuotas">
        <span className="small muted">Cómpralo a cuotas:</span>
        {f.krece && (
          <button type="button" className={`pastilla${choice === 'krece' ? ' activa' : ''}`} aria-pressed={choice === 'krece'} onClick={() => toggle('krece')}>
            <BrandLogo brand="krece" size={20} />Quiero pagar con Krece
          </button>
        )}
        {f.cashea && (
          <button type="button" className={`pastilla${choice === 'cashea' ? ' activa' : ''}`} aria-pressed={choice === 'cashea'} onClick={() => toggle('cashea')}>
            <BrandLogo brand="cashea" size={20} />Quiero pagar con Cashea
          </button>
        )}
      </div>
      {choice === 'krece' &&
        (base ? (
          <KreceCalculator code={p.code} name={p.name} priceBase={base} />
        ) : (
          <p className="aviso">La simulación de Krece no está disponible en este momento. Escríbenos por WhatsApp y te damos el plan.</p>
        ))}
      {choice === 'cashea' &&
        (base ? (
          <CasheaCalculator code={p.code} name={p.name} priceBase={base} />
        ) : (
          <section className="krece">
            <h2 className="krece-titulo"><span className="chip-financia chip-cashea"><BrandLogo brand="cashea" />Cashea</span> Paga a cuotas con Cashea</h2>
            <p className="small muted" style={{ margin: 0 }}>Escríbenos por WhatsApp y te indicamos la inicial y las cuotas para este producto.</p>
            <a className="btn btn-secundario btn-bloque" href={casheaLink} target="_blank" rel="noopener noreferrer">Pedir con Cashea por WhatsApp</a>
          </section>
        ))}
    </div>
  );
}
