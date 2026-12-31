import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { groupSizes, onePerGroup } from '../lib/variants';
import { logCategory, logEvent, logWhatsApp } from '../lib/stats';
import { PAGE_SIZE, ZINLI } from '../config';
import { isSoldOut } from '../lib/format';
import { matches, parseQuery, relevance } from '../lib/search';
import { useCatalog } from '../lib/useCatalog';
import { inCategory, useCategoryMenu } from '../lib/categories';
import { brandCounts, brandOf, filterPrice, inPriceRange, OTRAS, OTRAS_LABEL, parsePrice } from '../lib/filters';
import { activeFinancing, useRates } from '../lib/rates';
import { categoryShareLink } from '../lib/share';
import type { ProductListItem } from '../lib/types';

const SORTS: Record<string, { label: string; fn: (a: ProductListItem, b: ProductListItem) => number }> = {
  nombre: { label: 'Nombre (A-Z)', fn: (a, b) => a.name.localeCompare(b.name, 'es') },
  'precio-asc': { label: 'Precio: menor a mayor', fn: (a, b) => Number(a.price_offer ?? 1e9) - Number(b.price_offer ?? 1e9) },
  'precio-desc': { label: 'Precio: mayor a menor', fn: (a, b) => Number(b.price_offer ?? -1) - Number(a.price_offer ?? -1) },
  ahorro: {
    label: 'Mayor ahorro en divisa',
    fn: (a, b) => Number(b.price_max) - Number(b.price_offer) - (Number(a.price_max) - Number(a.price_offer)),
  },
};

export default function Catalog() {
  const { data: products, error, loading: loadingProducts } = useCatalog();
  const { menu: todoElMenu, parents, ready } = useCategoryMenu(products);
  const menu = todoElMenu.filter((m) => m.name !== ZINLI.name); // Zinli tiene su propia página, no productos
  // Los productos se muestran cuando ya se sabe qué subcategorías tiene cada principal.
  const data = ready ? products : null;
  const loading = loadingProducts || (!error && !data);
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const cat = params.get('cat') ?? '';
  const orden = SORTS[params.get('orden') ?? ''] ? (params.get('orden') as string) : 'nombre';
  const ocultarAgotados = params.get('agotados') === 'no';
  const marcas = useMemo(() => (params.get('marca') ?? '').split(',').filter(Boolean), [params]);
  const pmin = parsePrice(params.get('pmin'));
  const pmax = parsePrice(params.get('pmax'));
  const soloKrece = params.get('krece') === '1';
  const soloCashea = params.get('cashea') === '1';
  const rates = useRates();
  const [panel, setPanel] = useState(false);
  const [verTodas, setVerTodas] = useState(false);
  const [minInput, setMinInput] = useState(params.get('pmin') ?? '');
  const [maxInput, setMaxInput] = useState(params.get('pmax') ?? '');
  const [qInput, setQInput] = useState(q);
  const [shown, setShown] = useState(PAGE_SIZE);
  const sentinel = useRef<HTMLDivElement>(null);

  // Parámetros actuales leídos de la dirección (no de un render viejo), para que
  // un cambio con espera no borre otro que el cliente hizo mientras tanto.
  const currentParams = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '');

  function setParam(key: string, value: string) {
    const next = currentParams();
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

  // Precio: se aplica cuando el cliente deja de escribir.
  useEffect(() => {
    const t = setTimeout(() => {
      const now = currentParams();
      const next = currentParams();
      for (const [k, v] of [['pmin', minInput], ['pmax', maxInput]] as const) {
        const n = parsePrice(v.trim());
        if (n === null) next.delete(k);
        else next.set(k, String(n));
      }
      if (next.toString() !== now.toString()) setParams(next, { replace: true });
    }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minInput, maxInput]);

  // Al cambiar de categoría, las marcas elegidas de la anterior ya no aplican.
  const prevCat = useRef(cat);
  useEffect(() => {
    if (prevCat.current === cat) return;
    prevCat.current = cat;
    setVerTodas(false);
    if (currentParams().get('marca')) setParam('marca', '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat]);

  useEffect(() => {
    setShown(PAGE_SIZE);
  }, [q, cat, orden, ocultarAgotados, marcas, pmin, pmax, soloKrece, soloCashea]);

  const sizes = useMemo(() => groupSizes(data ?? []), [data]);

  // Categoría y búsqueda: definen qué marcas y precios se ofrecen en el panel.
  const base = useMemo(() => {
    let list = data ?? [];
    if (cat) list = list.filter((p) => inCategory(p.category, cat, parents));
    const query = q ? parseQuery(q) : [];
    // Busca también en la categoría y entiende sinónimos (celular = teléfono).
    if (q) list = list.filter((p) => matches(p, query));
    return list;
  }, [data, cat, q, parents]);

  // Todos los filtros del panel menos la marca (para contar cuántos hay de cada marca).
  const sinMarca = useMemo(
    () =>
      base.filter((p) => {
        if (ocultarAgotados && isSoldOut(p.stock)) return false;
        if (!inPriceRange(p, pmin, pmax)) return false;
        const f = activeFinancing(p, rates);
        if (soloKrece && !f.krece) return false;
        if (soloCashea && !f.cashea) return false;
        return true;
      }),
    [base, ocultarAgotados, pmin, pmax, soloKrece, soloCashea, rates],
  );

  const brands = useMemo(() => {
    const counts = brandCounts(sinMarca);
    // Una marca elegida sigue en la lista aunque otro filtro la deje en 0.
    for (const m of marcas) if (!counts.some(([b]) => b === m)) counts.push([m, 0]);
    return counts;
  }, [sinMarca, marcas]);

  const priceSpan = useMemo(() => {
    const v = base.map(filterPrice).filter((n) => !Number.isNaN(n));
    return v.length ? [Math.floor(Math.min(...v)), Math.ceil(Math.max(...v))] : null;
  }, [base]);

  const financiamiento = useMemo(() => {
    const f = base.map((p) => activeFinancing(p, rates));
    return { krece: f.some((x) => x.krece), cashea: f.some((x) => x.cashea) };
  }, [base, rates]);

  const results = useMemo(() => {
    let list = sinMarca;
    if (marcas.length) list = list.filter((p) => marcas.includes(brandOf(p)));
    const query = q ? parseQuery(q) : [];
    // Disponibles primero; al buscar con el orden por defecto, los más relevantes
    // (p. ej. la categoría Teléfonos al buscar "celular") van antes.
    const rel = q && orden === 'nombre' ? new Map(list.map((p) => [p.code, relevance(p, query)])) : null;
    // Variantes: una sola tarjeta por grupo (la primera según este orden).
    return onePerGroup(
      [...list].sort(
        (a, b) =>
          Number(isSoldOut(a.stock)) - Number(isSoldOut(b.stock)) ||
          (rel ? rel.get(b.code)! - rel.get(a.code)! : 0) ||
          SORTS[orden].fn(a, b),
      ),
    );
  }, [sinMarca, marcas, q, orden]);

  const activos = marcas.length + Number(pmin !== null || pmax !== null) + Number(ocultarAgotados) + Number(soloKrece) + Number(soloCashea);

  function toggleMarca(m: string) {
    setParam('marca', (marcas.includes(m) ? marcas.filter((x) => x !== m) : [...marcas, m]).join(','));
  }

  function limpiar() {
    const next = currentParams();
    for (const k of ['marca', 'pmin', 'pmax', 'agotados', 'krece', 'cashea']) next.delete(k);
    setParams(next, { replace: true });
    setMinInput('');
    setMaxInput('');
  }

  // Estadísticas: categoría visitada (solo si existe).
  const catExists = Boolean(cat) && menu.some((m) => m.name === cat || m.subs.includes(cat));
  useEffect(() => {
    if (catExists) logCategory(cat);
  }, [cat, catExists]);

  // Estadísticas: se registra lo que el cliente buscó cuando deja de escribir.
  useEffect(() => {
    if (!data || !q) return;
    const t = setTimeout(() => logEvent('busqueda', q, { results: results.length }), 1500);
    return () => clearTimeout(t);
  }, [data, q, results.length]);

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
      <div className="titulo-categoria">
        <h1>{cat || 'Catálogo'}</h1>
        {cat && (
          <a className="compartir-icono" onClick={() => logWhatsApp('categoria', cat)} title="Compartir categoría por WhatsApp" aria-label={`Compartir la categoría ${cat} por WhatsApp`} href={categoryShareLink(cat, data ? data.filter((p) => inCategory(p.category, cat, parents)).length : undefined)} target="_blank" rel="noopener noreferrer">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.6" y1="13.5" x2="15.4" y2="17.5" /><line x1="15.4" y1="6.5" x2="8.6" y2="10.5" /></svg>
          </a>
        )}
      </div>
      <div className="filtros">
        <div className="buscar">
          <label htmlFor="buscar" className="visually-hidden">Buscar por nombre o código</label>
          <input id="buscar" className="input" type="search" placeholder="Buscar por nombre o código…" value={qInput} onChange={(e) => setQInput(e.target.value)} />
        </div>
        <div>
          <label htmlFor="cat" className="visually-hidden">Categoría</label>
          <select id="cat" className="input" value={cat} onChange={(e) => setParam('cat', e.target.value)}>
            <option value="">Todas las categorías</option>
            {menu.map((m) => m.subs.length === 0
              ? <option key={m.name} value={m.name}>{m.name}</option>
              : (
                <optgroup key={m.name} label={m.name}>
                  <option value={m.name}>Todo en {m.name}</option>
                  {m.subs.map((s) => <option key={s} value={s}>{s}</option>)}
                </optgroup>
              ))}
          </select>
        </div>
        <div>
          <label htmlFor="orden" className="visually-hidden">Ordenar</label>
          <select id="orden" className="input" value={orden} onChange={(e) => setParam('orden', e.target.value === 'nombre' ? '' : e.target.value)}>
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </div>
        <button type="button" className="btn btn-secundario boton-filtros" aria-expanded={panel} aria-controls="panel-filtros" onClick={() => setPanel((v) => !v)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
          Filtrar{activos > 0 && <span className="filtros-n">{activos}</span>}
        </button>
      </div>

      <div className="catalogo-layout">
      <aside id="panel-filtros" className={`panel-filtros${panel ? ' abierto' : ''}`} aria-label="Filtros">
        <div className="panel-filtros-cab">
          <b>Filtrar</b>
          {activos > 0 && <button type="button" className="enlace" onClick={limpiar}>Quitar filtros</button>}
        </div>

        <fieldset className="filtro">
          <legend>Precio (transferencia)</legend>
          <div className="filtro-precio">
            <label>
              <span className="visually-hidden">Desde</span>
              <input className="input" inputMode="decimal" placeholder={priceSpan ? 'Mín $' + priceSpan[0] : 'Mínimo'} value={minInput} onChange={(e) => setMinInput(e.target.value)} />
            </label>
            <span aria-hidden="true">–</span>
            <label>
              <span className="visually-hidden">Hasta</span>
              <input className="input" inputMode="decimal" placeholder={priceSpan ? 'Máx $' + priceSpan[1] : 'Máximo'} value={maxInput} onChange={(e) => setMaxInput(e.target.value)} />
            </label>
          </div>
        </fieldset>

        {brands.some(([b]) => b !== OTRAS) && (
          <fieldset className="filtro">
            <legend>Marca</legend>
            {(verTodas ? brands : brands.slice(0, 8)).map(([b, n]) => (
              <label className="check filtro-opcion" key={b}>
                <input type="checkbox" checked={marcas.includes(b)} onChange={() => toggleMarca(b)} />
                <span>{b === OTRAS ? OTRAS_LABEL : b}</span>
                <span className="filtro-cuenta">{n}</span>
              </label>
            ))}
            {brands.length > 8 && (
              <button type="button" className="enlace" onClick={() => setVerTodas((v) => !v)}>{verTodas ? 'Ver menos' : `Ver las ${brands.length} marcas`}</button>
            )}
          </fieldset>
        )}

        {(financiamiento.krece || financiamiento.cashea || soloKrece || soloCashea) && (
          <fieldset className="filtro">
            <legend>Pago a cuotas</legend>
            {(financiamiento.krece || soloKrece) && (
              <label className="check filtro-opcion">
                <input type="checkbox" checked={soloKrece} onChange={(e) => setParam('krece', e.target.checked ? '1' : '')} />
                <span>Acepta Krece</span>
              </label>
            )}
            {(financiamiento.cashea || soloCashea) && (
              <label className="check filtro-opcion">
                <input type="checkbox" checked={soloCashea} onChange={(e) => setParam('cashea', e.target.checked ? '1' : '')} />
                <span>Acepta Cashea</span>
              </label>
            )}
          </fieldset>
        )}

        <fieldset className="filtro">
          <legend>Disponibilidad</legend>
          <label className="check filtro-opcion">
            <input type="checkbox" checked={ocultarAgotados} onChange={(e) => setParam('agotados', e.target.checked ? 'no' : '')} />
            <span>Ocultar agotados</span>
          </label>
        </fieldset>

        <button type="button" className="btn btn-primario btn-bloque cerrar-panel" onClick={() => setPanel(false)}>
          Ver {results.length === 1 ? '1 producto' : `${results.length} productos`}
        </button>
      </aside>

      <div className="catalogo-resultados">

      {error && <p className="aviso aviso-error">{error}</p>}
      {loading && <p className="cargando">Cargando productos…</p>}
      {data && (
        <p className="muted small" aria-live="polite">
          {results.length === 1 ? '1 producto' : `${results.length} productos`}
        </p>
      )}

      <div className="grilla">{results.slice(0, shown).map((p) => <ProductCard key={p.code} p={p} variants={sizes.get(p.variant_group ?? '') ?? 1} />)}</div>

      {shown < results.length && (
        <div ref={sentinel} style={{ textAlign: 'center', padding: 20 }}>
          <button className="btn btn-secundario" onClick={() => setShown((s) => s + PAGE_SIZE)}>Ver más productos</button>
        </div>
      )}
      {data && results.length === 0 && (
        <p className="aviso">
          No encontramos productos con esos filtros.{' '}
          {activos > 0 && <button type="button" className="enlace" onClick={limpiar}>Quitar filtros</button>}
        </p>
      )}
      </div>
      </div>
    </div>
  );
}
