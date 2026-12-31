import { useEffect, useRef, useState } from 'react';
import { ZINLI } from '../config';
import { bs, usd } from '../lib/format';
import { logCategory, logWhatsApp } from '../lib/stats';
import { parseAmount, zinliLink, zinliPct, zinliQuote, fetchZinliRate, type ZinliPay, type ZinliRate } from '../lib/zinli';

/** Recargas Zinli: el cliente simula cuánto paga y sigue por WhatsApp con el cálculo ya escrito. */
export default function Zinli() {
  const [tasa, setTasa] = useState<ZinliRate | null>();
  const rate = tasa?.value;
  const monto = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('50');
  const [pay, setPay] = useState<ZinliPay>('bs');
  const amount = parseAmount(text);
  const waiting = pay === 'bs' && tasa === undefined;
  const q = amount === null ? null : zinliQuote(amount, pay, rate);

  useEffect(() => {
    document.title = 'Recargas Zinli | DYM TECH';
    logCategory(ZINLI.name);
    let alive = true;
    fetchZinliRate().then((r) => alive && setTasa(r));
    return () => {
      alive = false;
      document.title = 'DYM TECH | Tecnología en Yaritagua con envíos a toda Venezuela';
    };
  }, []);

  return (
    <div className="contenedor seccion zinli">
      <h1>Recargas Zinli</h1>
      <p className="muted">Calcula cuánto pagas y envíanos tu pedido por WhatsApp.</p>
      <section className="krece" aria-label="Simulador de recarga">
        <div className="campo">
          <label htmlFor="zinli-monto">¿Cuánto quieres recargar? (USD)</label>
          <div className="zinli-monto"><span aria-hidden="true">$</span><input id="zinli-monto" ref={monto} placeholder="Escribe el monto" className="input" inputMode="decimal" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} /></div>
          <div className="krece-opciones">
            {ZINLI.suggestions.map((v) => <button key={v} type="button" className={`pastilla${amount === v ? ' activa' : ''}`} onClick={() => setText(String(v))}>${v}</button>)}
            <button type="button" className={`pastilla${amount === null || !ZINLI.suggestions.includes(amount) ? ' activa' : ''}`} onClick={() => { setText(''); monto.current?.focus(); }}>Otro monto</button>
          </div>
        </div>
        <fieldset className="krece-opciones">
          <legend className="label">¿Cómo vas a pagar?</legend>
          {([['bs', 'Bolívares'], ['usd', 'Divisa / USDT']] as const).map(([v, label]) => (
            <label key={v} className={`pastilla${pay === v ? ' activa' : ''}`}>
              <input type="radio" name="zinli-pago" value={v} checked={pay === v} onChange={() => setPay(v)} />
              {label}
            </label>
          ))}
        </fieldset>
        <div aria-live="polite">
          {q ? (
            <div className="krece-resultado">
              <div><span className="small muted">Recibes en Zinli</span><b>{usd(q.amount)}</b></div>
              <div><span className="small muted">Comisión ({q.pct} %)</span><b>{usd(q.fee)}</b></div>
              <div className="krece-total zinli-total">
                <span className="small muted">Total a pagar</span>
                {waiting
                  ? <span className="zinli-espera">Consultando tasa…</span>
                  : <span><b>{q.totalBs ? bs(q.totalBs) : usd(q.total)}</b>{q.totalBs && <span className="small muted">equivale a {usd(q.total)}</span>}</span>}
              </div>
            </div>
          ) : amount === null
            ? <p className="aviso">Escribe el monto que quieras en dólares, por ejemplo 35.</p>
            : <p className="aviso">Con divisa o USDT la recarga mínima es de {usd(ZINLI.usd.min)}. Para este monto puedes pagar en bolívares (comisión {zinliPct(amount, 'bs')} %).</p>}
        </div>
        {q && (waiting ? <button type="button" className="btn btn-primario btn-bloque" disabled>Consultando tasa…</button> : <a className="btn btn-primario btn-bloque" href={zinliLink(q, pay, tasa)} target="_blank" rel="noopener noreferrer" onClick={() => logWhatsApp('zinli')}>Pedir mi recarga por WhatsApp</a>)}
        <p className="small muted" style={{ margin: 0 }}>{q?.totalBs && rate ? `Calculado a ${bs(rate)} por dólar (promedio USDT). ` : ''}{q?.totalBs && tasa ? <><b>{tasa.note}</b> (hora de Venezuela). </> : ''}{pay === 'bs' && tasa === null ? 'El total en bolívares te lo damos por WhatsApp con la tasa del momento. ' : ''}{q?.totalBs ? 'Es una simulación: antes de que pagues verificamos que la tasa usada esté correcta y te confirmamos el total por WhatsApp.' : 'Es una simulación: confirmamos el total por WhatsApp antes de que pagues.'}</p>
      </section>
      <section>
        <h2>Nuestras comisiones</h2>
        <ul>
          <li><b>{ZINLI.bs.pct} %</b> si pagas en bolívares y recargas menos de $100</li>
          <li><b>{ZINLI.bs.pctFrom100} %</b> si pagas en bolívares y recargas $100 o más</li>
          <li><b>{ZINLI.usd.pct} %</b> si pagas en divisa o USDT, desde ${ZINLI.usd.min}</li>
        </ul>
      </section>
    </div>
  );
}
