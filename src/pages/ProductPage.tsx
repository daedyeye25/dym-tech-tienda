import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Financing from '../components/Financing';
import FinancingPicker from '../components/FinancingPicker';
import { WhatsAppIcon } from '../components/FloatingWhatsApp';
import { setContactProduct, shareLink } from '../lib/share';
import Prices from '../components/Prices';
import Stock from '../components/Stock';
import { Placeholder } from '../components/ProductCard';
import { CONSULTA_MAX, cart, useCart } from '../lib/cart';
import { logEvent, logView, logWhatsApp } from '../lib/stats';
import { rememberView } from '../lib/recent';
import RecentlyViewed from '../components/RecentlyViewed';
import { isSoldOut, maxUnits } from '../lib/format';
import { largeUrl, thumbUrl } from '../lib/images';
import { fetchProduct, fetchVariants } from '../lib/products';
import { byLabel } from '../lib/variants';
import { fetchRates, type Rates } from '../lib/rates';
import type { Product } from '../lib/types';

export default function ProductPage() {
  const { code = '' } = useParams();
  const [p, setP] = useState<Product | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState('');
  const [rates, setRates] = useState<Rates | null>(null);
  const [variants, setVariants] = useState<Awaited<ReturnType<typeof fetchVariants>>>([]);
  const inCart = useCart().find((i) => i.code === code)?.qty ?? 0;

  // El botón flotante de WhatsApp menciona el producto que se está viendo.
  useEffect(() => {
    setContactProduct(p ? { code: p.code, name: p.variant_name && variants.length > 1 ? `${p.variant_name} (${p.variant_label || p.name})` : p.name } : null);
    return () => setContactProduct(null);
  }, [p, variants.length]);

  useEffect(() => {
    setActive(0);
    // Al cambiar de variante se deja la página como está hasta que llegue la nueva (sin parpadeo de "Cargando…").
    setP((prev) => (prev && prev.variant_group ? prev : undefined));
    fetchProduct(code).then(setP).catch((e: Error) => setError(e.message));
  }, [code]);

  useEffect(() => {
    setVariants([]);
    if (p?.variant_group) fetchVariants(p.variant_group).then((v) => setVariants(v.sort(byLabel))).catch(() => setVariants([]));
  }, [p?.variant_group]);

  useEffect(() => {
    if (p?.krece || p?.cashea) fetchRates().then(setRates).catch(() => setRates(null));
  }, [p?.krece, p?.cashea]);

  // Estadísticas y "Vistos recientemente".
  useEffect(() => {
    if (!p) return;
    logView(p.code, p.name);
    rememberView(p.code);
  }, [p?.code]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (p) document.title = `${p.name} | DYM TECH`;
    return () => {
      document.title = 'DYM TECH | Tecnología en Yaritagua con envíos a toda Venezuela';
    };
  }, [p]);

  if (error) return <div className="contenedor seccion"><p className="aviso aviso-error">{error}</p></div>;
  if (p === undefined) return <p className="cargando">Cargando…</p>;
  if (p === null)
    return (
      <div className="contenedor seccion">
        <p className="aviso">Este producto no está disponible.</p>
        <p><Link to="/catalogo">Volver al catálogo</Link></p>
      </div>
    );

  const soldOut = isSoldOut(p.stock);
  const available = Math.max(0, (soldOut ? CONSULTA_MAX : maxUnits(p.stock)) - inCart);
  // Mientras llega la variante elegida, ya se muestra su foto (viene en la lista de variantes).
  const pending = code !== p.code ? variants.find((v) => v.code === code) : undefined;
  const img = pending ? pending.images[0] : p.images[active];

  function add() {
    const total = cart.add(
      { code: p!.code, name: p!.name, stock: Number(p!.stock), price_max: p!.price_max, price_offer: p!.price_offer, thumb: p!.images[0]?.thumb },
      qty,
    );
    if (soldOut) logEvent('consulta', p!.name, { code: p!.code });
    setMsg(soldOut ? `Quedó en tu carrito como consulta (${total}). Al enviar el pedido te diremos cuándo llega.` : `Tienes ${total} en el carrito.`);
    setQty(1);
  }

  return (
    <div className="contenedor">
      <nav className="small muted" style={{ paddingTop: 12 }} aria-label="Ruta">
        <Link to="/catalogo">Catálogo</Link> › <Link to={`/catalogo?cat=${encodeURIComponent(p.category)}`}>{p.category}</Link>
      </nav>
      <div className="producto">
        <div>
          <div className="galeria-principal">
            {img ? <img src={largeUrl(img)} alt={p.name} width="1000" height="1000" /> : <Placeholder />}
          </div>
          {p.images.length > 1 && (
            <div className="miniaturas">
              {p.images.map((im, i) => (
                <button key={im.id} onClick={() => setActive(i)} aria-current={i === active} aria-label={`Ver imagen ${i + 1}`}>
                  <img src={thumbUrl(im)} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="stack">
          <p className="muted small" style={{ margin: 0 }}>{p.category} · Cód. {p.code}{p.brand && ` · ${p.brand}`}</p>
          {variants.length > 1 && p.variant_name ? (
            <>
              <h1>{p.variant_name}</h1>
              <p className="small" style={{ margin: 0 }}>Opción elegida: <b>{p.variant_label || p.name}</b> · {p.name}</p>
            </>
          ) : (
            <h1>{p.name}</h1>
          )}
          <div className="caja-precios">
            <Prices max={p.price_max} offer={p.price_offer} />
          </div>
          {variants.length > 1 && (
            <div className="variantes" role="group" aria-label="Escoge una opción">
              <span className="small muted">Escoge una opción:</span>
              <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
                {variants.map((v) => (
                  <Link
                    key={v.code}
                    to={`/producto/${encodeURIComponent(v.code)}`}
                    replace
                    className={`pastilla variante${v.code === code ? ' activa' : ''}${isSoldOut(v.stock) ? ' variante-agotada' : ''}`}
                    aria-current={v.code === code ? 'true' : undefined}
                    title={isSoldOut(v.stock) ? 'Agotado' : undefined}
                  >
                    {v.variant_label || v.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
          <Stock stock={p.stock} />
          {soldOut && (
            <p className="aviso" style={{ margin: 0 }}>
              Este producto está agotado. Agrégalo al carrito como <b>consulta</b> y al enviar tu pedido por WhatsApp te diremos si lo conseguimos o cuándo llega.
            </p>
          )}
          {!soldOut && inCart > 0 && (
            <p className="aviso aviso-ok" style={{ margin: 0 }}>
              Ya tienes {inCart} en el <Link to="/carrito">carrito</Link>.{' '}
              {available > 0 ? `Puedes agregar ${available === 1 ? '1 más' : `hasta ${available} más`}.` : 'Ya tienes todas las unidades disponibles.'}
            </p>
          )}
          {soldOut && <Financing p={p} large />}
          {(
            <div className="row">
              <div className="cantidad">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Menos">−</button>
                <input
                  type="number" inputMode="numeric" min={1} max={available} value={qty} aria-label="Cantidad"
                  onChange={(e) => setQty(Math.max(1, Math.min(available || 1, Number(e.target.value) || 1)))}
                />
                <button onClick={() => setQty((q) => Math.min(available, q + 1))} aria-label="Más">+</button>
              </div>
              <button className="btn btn-primario" onClick={add} disabled={available <= 0}>
                {available <= 0 ? 'Máximo en el carrito' : soldOut ? 'Consultar disponibilidad' : 'Agregar al carrito'}
              </button>
            </div>
          )}
          <a className="btn btn-whatsapp" href={shareLink({ code: p.code, name: p.name, price_max: p.price_max, price_offer: p.price_offer })} target="_blank" rel="noopener noreferrer" onClick={() => logWhatsApp('compartir', p.code)}>
            <WhatsAppIcon size={20} /> Compartir por WhatsApp
          </a>
          <FinancingPicker p={p} rates={rates} soldOut={soldOut} />
          {msg && <p className="aviso aviso-ok" role="status">{msg} <Link to="/carrito">Ver carrito</Link></p>}
          {p.description && (
            <section>
              <h2>Descripción</h2>
              <p className="descripcion">{p.description}</p>
            </section>
          )}
          {p.specs.length > 0 && (
            <section>
              <h2>Especificaciones</h2>
              <table className="specs">
                <tbody>
                  {p.specs.map((s, i) => (
                    <tr key={i}><th scope="row">{s.k}</th><td>{s.v}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      </div>
      <RecentlyViewed exclude={p.code} />
    </div>
  );
}
