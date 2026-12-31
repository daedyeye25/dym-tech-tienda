import { useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCartCount } from '../lib/cart';
import { ZINLI } from '../config';
import AnnouncementBar from './AnnouncementBar';
import CategoryMenu from './CategoryMenu';
import { useCatalog } from '../lib/useCatalog';
import { useCategoryMenu } from '../lib/categories';

export default function Header() {
  const count = useCartCount();
  const navigate = useNavigate();
  const { pathname, search: qs } = useLocation();
  const [q, setQ] = useState('');
  const { data } = useCatalog();
  const { menu } = useCategoryMenu(data);
  const isAdmin = pathname.startsWith('/admin');
  const currentCat = pathname === '/catalogo' ? new URLSearchParams(qs).get('cat') : null;

  // Acceso oculto al panel (pedido de Daniel): 10 toques seguidos o más en el logo, el doble que en el pie de página.
  const taps = useRef<number[]>([]);
  const abierto = useRef(0); // último toque de la tanda que abrió el panel
  function tapLogo(e: MouseEvent) {
    const now = Date.now();
    // Los toques de más no sacan del panel; tras 2 s sin tocar, el logo vuelve a llevar al inicio.
    if (now - abierto.current < 2000) {
      abierto.current = now;
      e.preventDefault();
      return;
    }
    taps.current = [...taps.current.filter((t) => now - t < 6000), now];
    if (taps.current.length < 10) return;
    taps.current = [];
    abierto.current = now;
    e.preventDefault();
    navigate('/admin');
  }

  function search(e: FormEvent) {
    e.preventDefault();
    navigate(`/catalogo?q=${encodeURIComponent(q.trim())}`);
    setQ('');
  }

  return (
    <>
      <header className="header">
        <AnnouncementBar />
        <div className="contenedor header-inner">
          <Link to="/" className="header-logo" aria-label="DYM TECH, ir al inicio" onClick={tapLogo}>
            <img src="./logo-horizontal.png" alt="DYM TECH" width="135" height="40" />
          </Link>
          {!isAdmin && (
            <form className="header-buscar" role="search" onSubmit={search}>
              <label htmlFor="buscar-cabecera" className="visually-hidden">Buscar productos</label>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input id="buscar-cabecera" type="search" placeholder="Buscar productos…" value={q} onChange={(e) => setQ(e.target.value)} />
            </form>
          )}
          <nav className="header-nav" aria-label="Principal">
            <Link to="/catalogo" className="solo-movil" aria-label="Buscar productos">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </Link>
            <Link to="/catalogo" className="hide-sm">Catálogo</Link>
            <Link to="/carrito" className="cart-link" aria-label={`Carrito, ${count} productos`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="9" cy="20" r="1.5" />
                <circle cx="18" cy="20" r="1.5" />
                <path d="M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.5L21 8H6" />
              </svg>
              <span className="hide-sm">Carrito</span>
              {count > 0 && <span className="badge">{count}</span>}
            </Link>
          </nav>
        </div>
        {!isAdmin && menu.length > 0 && <CategoryMenu menu={menu} current={pathname === ZINLI.path ? ZINLI.name : pathname === '/catalogo' ? currentCat ?? '' : null} />}
      </header>
    </>
  );
}
