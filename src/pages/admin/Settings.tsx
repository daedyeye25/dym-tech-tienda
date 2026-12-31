import { useEffect, useState } from 'react';
import { getSettings, setNewProductsVisible } from '../../lib/admin';
import { financedPrice } from '../../lib/krece';
import { fetchRates, saveRates } from '../../lib/rates';
import { bs, toBs, usd } from '../../lib/format';
import Announcements from './Announcements';

/** 01/12/2026 20:05 (24 h, sin a. m./p. m.) */
const shortDate = (iso: string) =>
  new Date(iso).toLocaleString('es-VE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

function parseRate(s: string): number {
  const n = Number(s.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : NaN;
}

function RatesForm() {
  const [usdt, setUsdt] = useState('');
  const [bcv, setBcv] = useState('');
  const [tasa, setTasa] = useState<{ v: number | null; at?: string | null }>({ v: null });
  const [prom, setProm] = useState<{ v: number | null; at?: string | null }>({ v: null });
  const [updated, setUpdated] = useState<string | undefined>();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchRates()
      .then((r) => {
        setUsdt(r.usdt != null ? String(r.usdt) : '');
        setBcv(r.bcv != null ? String(r.bcv) : '');
        setTasa({ v: r.tasa_bcv, at: r.tasa_bcv_at });
        setProm({ v: r.usdt_prom, at: r.usdt_prom_at });
        setUpdated(r.updated_at);
      })
      .catch((e: Error) => setMsg({ ok: false, text: e.message }));
  }, []);

  const u = parseRate(usdt);
  const b = parseRate(bcv);
  const t = tasa.v;
  const valid = !Number.isNaN(u) && !Number.isNaN(b);

  async function save() {
    if (!valid) {
      setMsg({ ok: false, text: 'Escribe ambas tasas como números mayores que cero (ej. 58,40).' });
      return;
    }
    setBusy(true);
    try {
      await saveRates(u, b);
      setUpdated(new Date().toISOString());
      setMsg({ ok: true, text: 'Tasas guardadas. La tienda ya usa estos valores.' });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <h2>Tasas</h2>
      <p className="small muted">
        Precio Krece = precio divisa / USDT (redondeado hacia arriba al dólar) × Precio USDT ÷ Precio BCV, y el resultado redondeado normal al dólar.
        Con ese precio se calculan la inicial y las cuotas. Mientras falte alguna tasa, la calculadora Krece no se muestra.
        <br />USDT para Zinli: es el precio más alto entre compra y venta de alcambio.app; es informativo y se actualiza solo cada 30 minutos. Con él se calcula el total en bolívares de las recargas Zinli; Krece sigue usando el Precio USDT que escribes aquí.
        <br />Tasa BCV: es informativa y se actualiza sola cada 30 minutos con la tasa oficial. Precio en bolívares = Tasa BCV × precio de transferencia.
      </p>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <div className="campo" style={{ flex: 1, minWidth: 160 }}>
          <label htmlFor="usdt">Precio USDT (Bs)</label>
          <input id="usdt" className="input" inputMode="decimal" value={usdt} onChange={(e) => setUsdt(e.target.value)} placeholder="Ej. 58,40" />
        </div>
        <div className="campo" style={{ flex: 1, minWidth: 160 }}>
          <label htmlFor="bcv">Precio BCV (Bs)</label>
          <input id="bcv" className="input" inputMode="decimal" value={bcv} onChange={(e) => setBcv(e.target.value)} placeholder="Ej. 47,30" />
        </div>
        <div className="campo" style={{ flex: 1, minWidth: 160 }}>
          <label htmlFor="tasa">Tasa BCV (Bs) · automática</label>
          <input id="tasa" className="input" readOnly disabled value={t != null ? t.toLocaleString('es-VE', { maximumFractionDigits: 4 }) : 'Sin datos aún'} />
          {tasa.at && <span className="small muted" style={{ whiteSpace: 'nowrap' }}>Actualizada: {shortDate(tasa.at)}</span>}
        </div>
        <div className="campo" style={{ flex: 1, minWidth: 160 }}>
          <label htmlFor="usdt-prom">USDT para Zinli (Bs) · automático</label>
          <input id="usdt-prom" className="input" readOnly disabled value={prom.v != null ? prom.v.toLocaleString('es-VE', { maximumFractionDigits: 4 }) : 'Sin datos aún'} />
          {prom.at && <span className="small muted" style={{ whiteSpace: 'nowrap' }}>Actualizado: {shortDate(prom.at)}</span>}
        </div>
      </div>
      {valid && <p className="small muted" style={{ margin: 0 }}>Ejemplo: un producto de {usd(100)} en divisa queda en {usd(financedPrice(100, u, b))} con Krece.{t ? <> Uno de {usd(100)} por transferencia son {bs(toBs(100, t)!)}.</> : null}</p>}
      {updated && <p className="small muted" style={{ margin: 0 }}>Última actualización: {shortDate(updated)}</p>}
      <div className="row"><button className="btn btn-primario" onClick={save} disabled={busy}>{busy ? 'Guardando…' : 'Guardar tasas'}</button></div>
      {msg && <p className={`aviso ${msg.ok ? 'aviso-ok' : 'aviso-error'}`} role="status">{msg.text}</p>}
    </div>
  );
}

export default function Settings() {
  const [value, setValue] = useState<boolean | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    getSettings().then((s) => setValue(s.new_products_visible)).catch((e: Error) => setMsg(e.message));
  }, []);

  async function change(v: boolean) {
    setValue(v);
    try {
      await setNewProductsVisible(v);
      setMsg('Guardado.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <section className="stack" style={{ maxWidth: 640 }}>
      <h1>Ajustes</h1>
      <Announcements />
      <RatesForm />
      <h2>Productos nuevos</h2>
      {value !== null && (
        <div className="opciones">
          <label className="opcion">
            <input type="radio" name="nuevos" checked={value} onChange={() => change(true)} />
            <span><b>Publicar productos nuevos apenas tengan imagen</b><br /><span className="small muted">Recomendado. Un producto sin fotos nunca aparece en la tienda.</span></span>
          </label>
          <label className="opcion">
            <input type="radio" name="nuevos" checked={!value} onChange={() => change(false)} />
            <span><b>Dejar los productos nuevos ocultos</b><br /><span className="small muted">Tendrás que marcarlos como visibles a mano, uno por uno.</span></span>
          </label>
        </div>
      )}
      {msg && <p className="aviso" role="status">{msg}</p>}
      <p className="small muted">WhatsApp, dirección, redes sociales y garantía se editan en <code>src/config.ts</code> del repositorio.</p>
    </section>
  );
}
