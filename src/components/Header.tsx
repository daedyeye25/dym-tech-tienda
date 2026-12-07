import { useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useCartCount } from '../lib/cart';
import { categoriesOf, useCatalog } from '../lib/useCatalog';

export default function Header() {
  const count = useCartCount();
  const navigate = useNavigate();
  const { pathname, search: qs } = useLocation();
  const [q, setQ] = useState('');
  const { data } = useCatalog();
  const categories = data ? categoriesOf(data) : [];
  const isAdmin = pathname.startsWith('/admin');
  const currentCat = pathname === '/catalogo' ? new URLSearchParams(qs).get('cat') : null;

  function search(e: FormEvent) {
    e.preventDefault();
    navigate(`/catalogo?q=${encodeURIComponent(q.trim())}`);
    setQ('');
  }

  return (
    <>
      <div className="barra-aviso">
        <div className="contenedor">🚚 Envíos a toda Venezuela<span className="hide-sm"> por MRW y ZOOM · Retiro en tienda en Yaritagua</span></div>
      </div>
      <header className="header">
        <div className="contenedor header-inner">
          <Link to="/" className="header-logo" aria-label="DYM TECH, ir al inicio">
            <img src="./logo-horizontal-oscuro.png" alt="DYM TECH" width="135" height="40" />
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
        {!isAdmin && categories.length > 0 && (
          <nav className="menu-categorias" aria-label="Categorías">
            <div className="contenedor">
              <NavLink to="/catalogo" end className={() => (pathname === '/catalogo' && !currentCat ? 'activa' : '')}>Todo</NavLink>
              {categories.map((c) => (
                <Link key={c} to={`/catalogo?cat=${encodeURIComponent(c)}`} className={currentCat === c ? 'activa' : ''}>{c}</Link>
              ))}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
