import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import FloatingWhatsApp from './components/FloatingWhatsApp';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import Checkout from './pages/Checkout';
import Zinli from './pages/Zinli';
import NotFound from './pages/NotFound';
import { ZINLI } from './config';
import { supabaseConfigured } from './lib/supabase';
import { logVisit } from './lib/stats';

// El panel (y SheetJS) se carga aparte para que la tienda pese poco.
const Admin = lazy(() => import('./pages/admin/Admin'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  useEffect(() => {
    logVisit();
  }, []);
  return (
    <HashRouter>
      <ScrollToTop />
      <Header />
      <main id="contenido">
        {!supabaseConfigured && (
          <div className="contenedor" style={{ paddingTop: 12 }}>
            <p className="aviso aviso-error">Falta configurar Supabase (VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY). Revisa el README.</p>
          </div>
        )}
        <Suspense fallback={<p className="cargando">Cargando…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/catalogo" element={<Catalog />} />
            <Route path="/producto/:code" element={<ProductPage />} />
            <Route path={ZINLI.path} element={<Zinli />} />
            <Route path="/carrito" element={<CartPage />} />
            <Route path="/pedido" element={<Checkout />} />
            <Route path="/admin/*" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <FloatingWhatsApp />
    </HashRouter>
  );
}
