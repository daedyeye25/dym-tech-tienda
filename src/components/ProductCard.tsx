import { useState } from 'react';
import { Link } from 'react-router-dom';
import { cart } from '../lib/cart';
import { isSoldOut } from '../lib/format';
import { thumbUrl } from '../lib/images';
import type { ProductListItem } from '../lib/types';
import Financing from './Financing';
import Prices from './Prices';
import { logEvent } from '../lib/stats';
import Stock from './Stock';

export function Placeholder() {
  return (
    <div className="placeholder">
      <img src="./icon-192.png" alt="" loading="lazy" width="96" height="96" />
    </div>
  );
}

/** variants: cuántas variantes tiene su grupo; con más de una, la tarjeta lleva a escoger. */
export default function ProductCard({ p, variants = 1 }: { p: ProductListItem; variants?: number }) {
  const [added, setAdded] = useState(false);
  const soldOut = isSoldOut(p.stock);
  // En un grupo de variantes, la tarjeta usa la imagen del grupo (si el admin puso una).
  const img = variants > 1 && p.variant_image ? p.variant_image : p.images?.[0];
  const hasOffer = p.price_offer !== null && p.price_max !== null && Number(p.price_offer) < Number(p.price_max);

  function add() {
    cart.add({ code: p.code, name: p.name, stock: Number(p.stock), price_max: p.price_max, price_offer: p.price_offer, thumb: p.images?.[0]?.thumb });
    if (soldOut) logEvent('consulta', p.name, { code: p.code });
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  return (
    <article className="tarjeta">
      <Link to={`/producto/${encodeURIComponent(p.code)}`} className="tarjeta-img" tabIndex={-1} aria-hidden="true">
        {img ? <img src={thumbUrl(img)} alt="" loading="lazy" decoding="async" width="400" height="400" /> : <Placeholder />}
        {soldOut ? <span className="etiqueta">Agotado</span> : hasOffer && <span className="etiqueta etiqueta-oferta">Oferta</span>}
      </Link>
      <div className="tarjeta-cuerpo">
        <Link to={`/producto/${encodeURIComponent(p.code)}`} className="tarjeta-nombre">{variants > 1 && p.variant_name ? p.variant_name : p.name}</Link>
        <Prices max={p.price_max} offer={p.price_offer} />
        <Stock stock={p.stock} />
        <Financing p={p} />
        {variants > 1 ? (
          <Link to={`/producto/${encodeURIComponent(p.code)}`} className="btn btn-primario btn-chico btn-bloque">
            Ver {variants} opciones
          </Link>
        ) : (
          <button className={`btn btn-chico btn-bloque ${soldOut ? 'btn-secundario' : 'btn-primario'}`} onClick={add} aria-live="polite" title={soldOut ? 'Agrégalo para preguntar cuándo llega' : undefined}>
            {added ? (soldOut ? '✓ En consulta' : '✓ Agregado') : soldOut ? 'Consultar disponibilidad' : 'Agregar'}
          </button>
        )}
      </div>
    </article>
  );
}
