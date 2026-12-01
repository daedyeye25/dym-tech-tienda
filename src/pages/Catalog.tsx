import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { PAGE_SIZE } from '../config';
import { fold, isSoldOut } from '../lib/format';
import { categoriesOf, useCatalog } from '../lib/useCatalog';
import type { ProductListItem } from '../lib/types';

const SORTS: Record<string, { label: string; fn: (a: ProductListItem, b: ProductListItem) => number }> = {
  nombre: { label: 'Nombre (A-Z)', fn: (a, b) => a.name.localeCompare(b.name, 'es') },
  'precio-asc': { label: 'Precio: menor a mayor', fn: (a, b) => Number(a.price_offer ?? 1e9) - Number(b.price_offer ?? 1e9) },
  'precio-desc': { label: 'Precio: mayor a menor', fn: (a, b) => Number(b.price_offer ?? -1) - Number(a.price_offer ?? -1) },
  ahorro: {
    label: 'Mayor ahorro en efectivo',
    fn: (a, b) => Number(b.price_max) - Number(b.price_offer) - (Number(a.price_max) - Number(a.price_offer)),
  },
};

export default function Catalog() {
  const { data, error, loading } = useCatalog();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const cat = params.get('cat') ?? '';
  const orden = SORTS[params.get('orden') ?? ''] ? (params.get('orden') as string) : 'nombre';
  const ocultarAgotados = params.get('agotados') === 'no';
  const [qInput, setQInput] = useState(q);
  const [shown, setShown] = useState(PAGE_SIZE);
  const sentinel = useRef<HTMLDivElement>(null);

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  // Búsqueda con pequeña espera para no filtrar en cada tecla.
  useEffect(() => {
    const t = setTimeout(() => q !== qInput.trim() && setParam('q', qInput.trim()), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qInput]);

  useEffect(() => {
    setShown(PAGE_SIZE);
  }, [q, cat, orden, ocultarAgotados]);

  const categories = useMemo(() => categoriesOf(data ?? []), [data]);

  const results = useMemo(() => {
    let list = data ?? [];
    if (cat) list = list.filter((p) => p.category === cat);
    if (ocultarAgotados) list = list.filter((p) => !isSoldOut(p.stock));
    if (q) {
      const words = fold(q).split(/\s+/).filter(Boolean);
      list = list.filter((p) => {
        const hay = fold(`${p.name} ${p.code} ${p.brand ?? ''}`);
        return words.every((w) => hay.includes(w));
      });
    }
    // Disponibles primero, luego el orden elegido.
    return [...list].sort((a, b) => Number(isSoldOut(a.stock)) - Number(isSoldOut(b.stock)) || SORTS[orden].fn(a, b));
  }, [data, cat, q, orden, ocultarAgotados]);

  // Carga progresiva al llegar al final.
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) setShown((s) => s + PAGE_SIZE);
    }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [results.length]);

  return (
    <div className="contenedor seccion">
      <h1>{cat || 'Catálogo'}</h1>
      <div className="filtros">
        <div className="buscar">
          <label htmlFor="buscar" className="visually-hidden">Buscar por nombre o código</label>
          <input id="buscar" className="input" type="search" placeholder="Buscar por nombre o código…" value={qInput} onChange={(e) => setQInput(e.target.value)} />
        </div>
        <div>
          <label htmlFor="cat" className="visually-hidden">Categoría</label>
          <select id="cat" className="input" value={cat} onChange={(e) => setParam('cat', e.target.value)}>
            <option value="">Todas las categorías</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="orden" className="visually-hidden">Ordenar</label>
          <select id="orden" className="input" value={orden} onChange={(e) => setParam('orden', e.target.value === 'nombre' ? '' : e.target.value)}>
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </div>
        <label className="check">
          <input type="checkbox" checked={ocultarAgotados} onChange={(e) => setParam('agotados', e.target.checked ? 'no' : '')} />
          Ocultar agotados
        </label>
      </div>

      {error && <p className="aviso aviso-error">{error}</p>}
      {loading && <p className="cargando">Cargando productos…</p>}
      {data && (
        <p className="muted small" aria-live="polite">
          {results.length === 1 ? '1 producto' : `${results.length} productos`}
        </p>
      )}

      <div className="grilla">{results.slice(0, shown).map((p) => <ProductCard key={p.code} p={p} />)}</div>

      {shown < results.length && (
        <div ref={sentinel} style={{ textAlign: 'center', padding: 20 }}>
          <button className="btn btn-secundario" onClick={() => setShown((s) => s + PAGE_SIZE)}>Ver más productos</button>
        </div>
      )}
      {data && results.length === 0 && <p className="aviso">No encontramos productos con esos filtros.</p>}
    </div>
  );
}
