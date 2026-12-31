import StorePhotos from './StorePhotos';
import { useEffect, useState, type FormEvent } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../lib/supabase';
import { markAdminDevice } from '../../lib/stats';
import Upload from './Upload';
import ProductList from './ProductList';
import ProductEdit from './ProductEdit';
import History from './History';
import BulkImages from './BulkImages';
import Settings from './Settings';
import Variants from './Variants';
import Categories from './Categories';
import Stats from './Stats';
import Banners from './Banners';
import Review from './Review';
import Profit from './Profit';
import { countPendingDrafts } from '../../lib/drafts';
import { productsPath } from '../../lib/adminFilters';

export default function Admin() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [porRevisar, setPorRevisar] = useState(0);

  useEffect(() => {
    document.title = 'Administración | DYM TECH';
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) {
      setIsAdmin(null);
      return;
    }
    supabase.rpc('is_admin').then(({ data }) => {
      setIsAdmin(Boolean(data));
      if (data) {
        markAdminDevice();
        countPendingDrafts().then(setPorRevisar).catch(() => setPorRevisar(0));
      }
    });
  }, [session]);

  if (session === undefined) return <p className="cargando">Cargando…</p>;
  if (!session) return <Login />;
  if (isAdmin === null) return <p className="cargando">Verificando permisos…</p>;
  if (!isAdmin)
    return (
      <div className="contenedor seccion stack" style={{ maxWidth: 480 }}>
        <p className="aviso aviso-error">Esta cuenta no tiene permisos de administrador. Revisa el paso "Hacer admin" de la guía.</p>
        <button className="btn btn-secundario" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
      </div>
    );

  return (
    <div className="contenedor">
      <nav className="admin-nav" aria-label="Administración">
        <NavLink to="/admin" end>Cargar Excel</NavLink>
        <NavLink to={productsPath()}>Productos</NavLink>
        {porRevisar > 0 && <NavLink to="/admin/revisar">Por revisar <span className="contador">{porRevisar}</span></NavLink>}
        <NavLink to="/admin/imagenes">Imágenes masivas</NavLink>
        <NavLink to="/admin/variantes">Variantes</NavLink>
        <NavLink to="/admin/categorias">Categorías</NavLink>
        <NavLink to="/admin/banners">Banners</NavLink>
        <NavLink to="/admin/fotos">Fotos de la tienda</NavLink>
        <NavLink to="/admin/utilidad">Utilidad</NavLink>
        <NavLink to="/admin/estadisticas">Estadísticas</NavLink>
        <NavLink to="/admin/historial">Historial</NavLink>
        <NavLink to="/admin/ajustes">Ajustes</NavLink>
        <span className="spacer" />
        <button className="btn btn-secundario btn-chico" onClick={() => supabase.auth.signOut()}>Cerrar sesión</button>
      </nav>
      <Routes>
        <Route index element={<Upload />} />
        <Route path="productos" element={<ProductList />} />
        <Route path="productos/:code" element={<ProductEdit />} />
        <Route path="revisar" element={<Review />} />
        <Route path="imagenes" element={<BulkImages />} />
        <Route path="variantes" element={<Variants />} />
        <Route path="categorias" element={<Categories />} />
        <Route path="banners" element={<Banners />} />
        <Route path="fotos" element={<StorePhotos />} />
        <Route path="utilidad" element={<Profit />} />
        <Route path="estadisticas" element={<Stats />} />
        <Route path="historial" element={<History />} />
        <Route path="ajustes" element={<Settings />} />
      </Routes>
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(error.message === 'Invalid login credentials' ? 'Correo o contraseña incorrectos.' : error.message);
  }

  return (
    <div className="contenedor seccion" style={{ maxWidth: 420 }}>
      <form className="stack" onSubmit={submit}>
        <h1>Administración</h1>
        <div className="campo">
          <label htmlFor="email">Correo</label>
          <input id="email" className="input" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="password">Contraseña</label>
          <input id="password" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="aviso aviso-error" role="alert">{error}</p>}
        <button className="btn btn-primario btn-bloque" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </div>
  );
}
