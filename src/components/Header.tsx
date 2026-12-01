import { Link } from 'react-router-dom';
import { useCartCount } from '../lib/cart';

export default function Header() {
  const count = useCartCount();
  return (
    <header className="header">
      <div className="contenedor header-inner">
        <Link to="/" className="header-logo" aria-label="DYM TECH, ir al inicio">
          <img src="./logo-horizontal.png" alt="DYM TECH" width="115" height="34" />
        </Link>
        <nav className="header-nav" aria-label="Principal">
          <Link to="/catalogo">Catálogo</Link>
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
    </header>
  );
}
