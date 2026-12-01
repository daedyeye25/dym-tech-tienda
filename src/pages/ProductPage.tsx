import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Financing from '../components/Financing';
import KreceCalculator from '../components/KreceCalculator';
import Prices from '../components/Prices';
import Stock from '../components/Stock';
import { Placeholder } from '../components/ProductCard';
import { cart, useCart } from '../lib/cart';
import { isSoldOut, maxUnits } from '../lib/format';
import { largeUrl, thumbUrl } from '../lib/images';
import { fetchProduct } from '../lib/products';
import { financedPrice } from '../lib/krece';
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
  const inCart = useCart().find((i) => i.code === code)?.qty ?? 0;

  useEffect(() => {
    setP(undefined);
    setActive(0);
    fetchProduct(code).then(setP).catch((e: Error) => setError(e.message));
  }, [code]);

  useEffect(() => {
    if (p?.krece) fetchRates().then(setRates).catch(() => setRates(null));
  }, [p?.krece]);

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
  const available = Math.max(0, maxUnits(p.stock) - inCart);
  const img = p.images[active];

  function add() {
    const total = cart.add(
      { code: p!.code, name: p!.name, stock: Number(p!.stock), price_max: p!.price_max, price_offer: p!.price_offer, thumb: p!.images[0]?.thumb },
      qty,
    );
    setMsg(`Tienes ${total} en el carrito.`);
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
          <h1>{p.name}</h1>
          <div className="caja-precios">
            <Prices max={p.price_max} offer={p.price_offer} />
          </div>
          <Stock stock={p.stock} />
          <Financing p={p} large />
          {!soldOut && (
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
                {available <= 0 ? 'Máximo en el carrito' : 'Agregar al carrito'}
              </button>
            </div>
          )}
          {(() => {
            const base = p.krece && !soldOut && rates ? financedPrice(p.price_offer, rates.usdt, rates.bcv) : null;
            return base ? <KreceCalculator code={p.code} name={p.name} priceBase={base} /> : null;
          })()}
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
    </div>
  );
}
