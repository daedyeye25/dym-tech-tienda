import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Placeholder } from '../components/ProductCard';
import { PRICE_LABEL } from '../config';
import { cart, lineLimit, useCart, type CartNotice } from '../lib/cart';
import { usd } from '../lib/format';
import { imageUrl } from '../lib/images';

export function cartTotals(all: ReturnType<typeof useCart>) {
  const items = all.filter((i) => !i.consulta); // las consultas de agotados no suman
  const offer = items.reduce((t, i) => t + i.qty * Number(i.price_offer ?? i.price_max ?? 0), 0);
  const max = items.reduce((t, i) => t + i.qty * Number(i.price_max ?? i.price_offer ?? 0), 0);
  return { offer: Math.round(offer * 100) / 100, max: Math.round(max * 100) / 100 };
}

export default function CartPage() {
  const items = useCart();
  const [notices, setNotices] = useState<CartNotice[]>([]);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  // Al abrir el carrito se revisa el stock y los precios actuales.
  useEffect(() => {
    cart.revalidate().then(setNotices).catch(() => setError('No pudimos verificar el stock. Revisa tu conexión.')).finally(() => setChecking(false));
  }, []);

  const totals = cartTotals(items);

  return (
    <div className="contenedor">
      <div className="layout-carrito">
        <section>
          <h1>Tu carrito</h1>
          {checking && <p className="muted small">Verificando disponibilidad…</p>}
          {error && <p className="aviso aviso-error">{error}</p>}
          {notices.length > 0 && (
            <div className="aviso" role="status">
              {notices.map((n) => <div key={n.code}><b>{n.name}</b> {n.text}.</div>)}
            </div>
          )}
          {items.length === 0 ? (
            <p className="aviso">Tu carrito está vacío. <Link to="/catalogo">Ver catálogo</Link></p>
          ) : (
            <>
              {items.map((i) => (
                <div className="linea" key={i.code}>
                  <div className="linea-img">{i.thumb ? <img src={imageUrl(i.thumb)} alt="" loading="lazy" /> : <Placeholder />}</div>
                  <div className="stack" style={{ minWidth: 0 }}>
                    <Link to={`/producto/${encodeURIComponent(i.code)}`} className="tarjeta-nombre" style={{ minHeight: 0 }}>{i.name}</Link>
                    {i.consulta ? (
                      <div className="small"><span className="etiqueta-consulta">Consulta</span> Agotado · Cód. {i.code}. Te diremos si lo conseguimos o cuándo llega.</div>
                    ) : (
                      <div className="small muted">
                        Cód. {i.code} · {usd(i.price_max)} transferencia · {usd(i.price_offer)} divisa/USDT
                      </div>
                    )}
                    <div className="row">
                      <div className="cantidad">
                        <button onClick={() => cart.setQty(i.code, i.qty - 1)} aria-label={`Quitar una unidad de ${i.name}`}>−</button>
                        <input
                          type="number" inputMode="numeric" min={1} max={lineLimit(i)} value={i.qty} aria-label={`Cantidad de ${i.name}`}
                          onChange={(e) => cart.setQty(i.code, Number(e.target.value) || 1)}
                        />
                        <button onClick={() => cart.setQty(i.code, i.qty + 1)} disabled={i.qty >= lineLimit(i)} aria-label={`Agregar una unidad de ${i.name}`}>+</button>
                      </div>
                      <button className="btn btn-secundario btn-chico" onClick={() => cart.remove(i.code)}>Quitar</button>
                      {i.qty >= lineLimit(i) && !i.consulta && <span className="small muted">Máximo disponible</span>}
                    </div>
                  </div>
                </div>
              ))}
              <p style={{ marginTop: 12 }}>
                {confirming ? (
                  <span className="row">
                    <span className="small">¿Vaciar el carrito?</span>
                    <button className="btn btn-peligro btn-chico" onClick={() => { cart.clear(); setConfirming(false); }}>Sí, vaciar</button>
                    <button className="btn btn-secundario btn-chico" onClick={() => setConfirming(false)}>No</button>
                  </span>
                ) : (
                  <button className="btn btn-peligro btn-chico" onClick={() => setConfirming(true)}>Vaciar carrito</button>
                )}
              </p>
            </>
          )}
        </section>

        {items.length > 0 && (
          <aside className="resumen stack" aria-label="Resumen">
            <div className="precio"><span className="precio-label">{PRICE_LABEL.max}</span><b className="precio-valor">{usd(totals.max)}</b></div>
            <div className="precio"><span className="precio-label">{PRICE_LABEL.offer}</span><b className="precio-valor" style={{ color: 'var(--naranja-texto)' }}>{usd(totals.offer)}</b></div>
            {items.some((i) => i.consulta) && (
              <p className="small" style={{ margin: 0 }}>
                {items.filter((i) => i.consulta).length === 1 ? '1 producto agotado va' : `${items.filter((i) => i.consulta).length} productos agotados van`} como consulta y no suma al total.
              </p>
            )}
            <p className="small muted" style={{ margin: 0 }}>El total final depende de la forma de pago. El envío se cotiza por WhatsApp.</p>
            <Link to="/pedido" className="btn btn-primario btn-bloque">{items.every((i) => i.consulta) ? 'Enviar consulta' : 'Finalizar pedido'}</Link>
          </aside>
        )}
      </div>
    </div>
  );
}
