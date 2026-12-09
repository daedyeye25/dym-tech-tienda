import { useState } from 'react';
import { CASHEA, STORE } from '../config';
import { usd } from '../lib/format';
import BrandLogo from './BrandLogo';

const cents = (n: number) => Math.round(Math.round(n * 1e4) / 100) / 100;

/** Calculadora Cashea: el cliente escoge su nivel en la app y ve su inicial y sus 3 cuotas quincenales. */
export default function CasheaCalculator({ code, name, priceBase }: { code: string; name: string; priceBase: number }) {
  const [lv, setLv] = useState(CASHEA.levels[0].level);
  const sel = CASHEA.levels.find((l) => l.level === lv) ?? CASHEA.levels[0];
  const initial = cents((priceBase * sel.pct) / 100);
  const installment = cents((priceBase - initial) / CASHEA.installments);
  const tooLow = priceBase < CASHEA.minPurchase;

  const text = [
    `Hola DYM TECH 👋 Quiero comprar con *Cashea*:`,
    `📱 ${name} (Cód. ${code})`,
    `💵 Precio: ${usd(priceBase)}`,
    `⭐ Mi nivel en Cashea: ${sel.level} (${sel.name})`,
    `✅ Inicial ${sel.pct}%: ${usd(initial)}`,
    `🗓️ ${CASHEA.installments} cuotas quincenales de ${usd(installment)}`,
  ].join('\n');
  const link = `https://api.whatsapp.com/send?phone=${STORE.whatsapp}&text=${encodeURIComponent(text)}`;

  return (
    <section className="krece" aria-labelledby="cashea-titulo">
      <h2 id="cashea-titulo" className="krece-titulo"><span className="chip-financia chip-cashea"><BrandLogo brand="cashea" />Cashea</span> Calcula tu inicial</h2>
      <fieldset className="krece-opciones">
        <legend className="small muted">¿Qué nivel tienes en la app de Cashea?</legend>
        {CASHEA.levels.map((l) => (
          <label key={l.level} className={`pastilla${l.level === lv ? ' activa' : ''}`}>
            <input type="radio" name="cashea-nivel" value={l.level} checked={l.level === lv} onChange={() => setLv(l.level)} />
            Nivel {l.level}
          </label>
        ))}
      </fieldset>
      <p className="small muted" style={{ margin: 0 }}>Nivel {sel.level} ({sel.name}): inicial desde {sel.pct} %.</p>
      <div className="krece-resultado" aria-live="polite">
        <div><span className="small muted">Inicial ({sel.pct} %)</span><b>{usd(initial)}</b></div>
        <div><span className="small muted">{CASHEA.installments} cuotas quincenales de</span><b>{usd(installment)}</b></div>
        <div className="krece-total"><span className="small muted">Total a pagar (sin intereses)</span><b>{usd(priceBase)}</b></div>
      </div>
      {tooLow && <p className="aviso">Cashea pide una compra mínima de ${CASHEA.minPurchase}.</p>}
      <p className="small muted" style={{ margin: 0 }}>Cuotas cada 14 días, sin interés. Algunos aliados y campañas bajan la inicial o dan más cuotas según tu nivel. La aprobación y el plan final los confirma Cashea.</p>
      <a className="btn btn-secundario btn-bloque" href={link} target="_blank" rel="noopener noreferrer">Pedir con Cashea por WhatsApp</a>
    </section>
  );
}
