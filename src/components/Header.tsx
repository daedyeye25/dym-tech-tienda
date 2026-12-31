import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useCartCount } from '../lib/cart';
import AnnouncementBar from './AnnouncementBar';
import { useCatalog, useMenuCategories } from '../lib/useCatalog';

export default function Header() {
  const count = useCartCount();
  const navigate = useNavigate();
  const { pathname, search: qs } = useLocation();
  const [q, setQ] = useState('');
  const { data } = useCatalog();
  const categories = useMenuCategories(data);
  const [menuAbierto, setMenuAbierto] = useState(false);
  const isAdmin = pathname.startsWith('/admin');
  const currentCat = pathname === '/catalogo' ? new URLSearchParams(qs).get('cat') : null;

  // Al escoger una categoría (o cambiar de página) el menú del celular se cierra.
  useEffect(() => setMenuAbierto(false), [pathname, qs]);

  // El botón "Ver todas" sale solo si hay categorías que no caben (sirve con cualquier cantidad).
  const lista = useRef<HTMLDivElement>(null);
  const [hayMas, setHayMas] = useState(false);
  useEffect(() => {
    const el = lista.current;
    if (!el || menuAbierto) return;
    const medir = () => setHayMas(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [categories, menuAbierto, isAdmin]);

  // En el celular, la fila se desliza hasta la categoría abierta.
  useEffect(() => {
    const el = lista.current;
    const activa = el?.querySelector<HTMLElement>('.activa');
    if (el && activa && !menuAbierto) el.scrollLeft = activa.offsetLeft - el.offsetLeft - 40;
  }, [categories, currentCat, menuAbierto]);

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
          <Link to="/" className="header-logo" aria-label="DYM TECH, ir al inicio">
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
        {!isAdmin && categories.length > 0 && (
          <nav className="menu-categorias" aria-label="Categorías">
            <div className="contenedor">
              <div id="lista-categorias" ref={lista} className={`menu-lista${menuAbierto ? ' abierta' : ''}`}>
                <NavLink to="/catalogo" end className={() => (pathname === '/catalogo' && !currentCat ? 'activa' : '')}>Todo</NavLink>
                {categories.map((c) => (
                  <Link key={c} to={`/catalogo?cat=${encodeURIComponent(c)}`} className={currentCat === c ? 'activa' : ''}>{c}</Link>
                ))}
              </div>
              {(hayMas || menuAbierto) && <button type="button" className="menu-ver-todas" aria-expanded={menuAbierto} aria-controls="lista-categorias" onClick={() => setMenuAbierto((v) => !v)}>
                {menuAbierto ? 'Cerrar ▴' : 'Ver todas ▾'}
              </button>}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
