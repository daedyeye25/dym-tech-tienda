import BrandLogo from './BrandLogo';
import { useState } from 'react';
import { KRECE, STORE } from '../config';
import { usd } from '../lib/format';
import { initialOptions, krecePlan } from '../lib/krece';

/** Calculadora Krece: el cliente escoge la inicial y (si hay opciones) el número de cuotas. */
export default function KreceCalculator({ code, name, priceBase }: { code: string; name: string; priceBase: number }) {
  const pcts = initialOptions();
  const [pct, setPct] = useState(pcts[0]);
  const [n, setN] = useState(KRECE.plans[KRECE.plans.length - 1].installments);
  const plan = krecePlan(priceBase, pct, n);

  const text = [
    `Hola DYM TECH 👋 Quiero comprar con *Krece*:`,
    `📱 ${name} (Cód. ${code})`,
    `💵 Precio Krece: ${usd(priceBase)}`,
    `✅ Inicial ${pct}%: ${usd(plan.initial)}`,
    `🗓️ ${n} cuotas de ${usd(plan.installment)}`,
    `🧾 Total con Krece: ${usd(plan.total)}`,
  ].join('\n');
  const link = `https://api.whatsapp.com/send?phone=${STORE.whatsapp}&text=${encodeURIComponent(text)}`;

  return (
    <section className="krece" aria-labelledby="krece-titulo">
      <h2 id="krece-titulo" className="krece-titulo"><span className="chip-financia chip-krece"><BrandLogo brand="krece" />Krece</span> Calcula tu inicial</h2>
      <fieldset className="krece-opciones">
        <legend className="small muted">Inicial</legend>
        {pcts.map((v) => (
          <label key={v} className={`pastilla${v === pct ? ' activa' : ''}`}>
            <input type="radio" name="krece-pct" value={v} checked={v === pct} onChange={() => setPct(v)} />
            {v} %
          </label>
        ))}
      </fieldset>
      {KRECE.plans.length > 1 && (
        <fieldset className="krece-opciones">
          <legend className="small muted">Cuotas</legend>
          {KRECE.plans.map(({ installments: v }) => (
            <label key={v} className={`pastilla${v === n ? ' activa' : ''}`}>
              <input type="radio" name="krece-n" value={v} checked={v === n} onChange={() => setN(v)} />
              {v} cuotas
            </label>
          ))}
        </fieldset>
      )}
      <div className="krece-resultado" aria-live="polite">
        <div><span className="small muted">Inicial ({pct} %)</span><b>{usd(plan.initial)}</b></div>
        <div><span className="small muted">{n} cuotas de</span><b>{usd(plan.installment)}</b></div>
        <div className="krece-total"><span className="small muted">Total a pagar con Krece</span><b>{usd(plan.total)}</b></div>
      </div>
      <p className="small muted" style={{ margin: 0 }}>Precio con Krece: {usd(priceBase)}. La aprobación y el plan final los confirma Krece en la tienda.</p>
      <a className="btn btn-secundario btn-bloque" href={link} target="_blank" rel="noopener noreferrer">Pedir con Krece por WhatsApp</a>
    </section>
  );
}
