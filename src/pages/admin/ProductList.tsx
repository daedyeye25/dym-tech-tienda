import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchAllProducts, setFinancingBulk, storageUsed } from '../../lib/admin';
import { isSoldOut, usd } from '../../lib/format';
import { matches, parseQuery } from '../../lib/search';
import { STORAGE_LIMIT_BYTES, thumbUrl } from '../../lib/images';
import type { Product } from '../../lib/types';
import { clearRatesCache, fetchRates, setFinancingEnabled } from '../../lib/rates';

/** Interruptores generales: apagan Krece o Cashea en toda la tienda y guardan lo marcado en cada producto. */
function FinancingSwitches() {
  const [on, setOn] = useState<{ krece_on: boolean; cashea_on: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    clearRatesCache();
    fetchRates().then((r) => setOn({ krece_on: r.krece_on, cashea_on: r.cashea_on })).catch((e: Error) => setErr(e.message));
  }, []);
  async function toggle(k: 'krece_on' | 'cashea_on') {
    if (!on) return;
    setBusy(true);
    setErr('');
    try {
      await setFinancingEnabled({ [k]: !on[k] });
      setOn({ ...on, [k]: !on[k] });
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  }
  if (!on) return err ? <p className="aviso aviso-error">{err}</p> : null;
  return (
    <div className="stack caja-precios" style={{ gap: 8 }}>
      <b>Krece y Cashea en la tienda</b>
      <span className="small muted">Desactivar los oculta en toda la tienda sin borrar qué productos los aceptan. Al activarlos de nuevo vuelven solos en los mismos productos.</span>
      <div className="row" style={{ gap: 8 }}>
        {(['krece_on', 'cashea_on'] as const).map((k) => (
          <button key={k} type="button" className={`pastilla${on[k] ? ' activa' : ''}`} aria-pressed={on[k]} disabled={busy} onClick={() => toggle(k)}>
            {k === 'krece_on' ? 'Krece' : 'Cashea'}: {on[k] ? 'activo' : 'desactivado'}
          </button>
        ))}
      </div>
      {err && <p className="aviso aviso-error">{err}</p>}
    </div>
  );
}

const FILTERS: Record<string, { label: string; fn: (p: Product) => boolean }> = {
  todos: { label: 'Todos', fn: () => true },
  'sin-imagen': { label: 'Sin imagen', fn: (p) => p.images.length === 0 },
  agotados: { label: 'Agotados', fn: (p) => isSoldOut(p.stock) },
  publicados: { label: 'Publicados en la tienda', fn: (p) => p.visible && p.images.length > 0 && !p.name_review },
  'nombre-cambiado': { label: 'Pausados por cambio de nombre', fn: (p) => p.name_review },
  ocultos: { label: 'Ocultos a mano', fn: (p) => !p.visible },
  'no-presentes': { label: 'No presentes en la última carga', fn: (p) => !p.in_last_upload },
  destacados: { label: 'Destacados', fn: (p) => p.featured },
  krece: { label: 'Aceptan Krece', fn: (p) => p.krece },
  cashea: { label: 'Aceptan Cashea', fn: (p) => p.cashea },
  'sin-financiamiento': { label: 'Sin Krece ni Cashea', fn: (p) => !p.krece && !p.cashea },
};

const PAGE = 50;

export default function ProductList() {
  const [all, setAll] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const cat = params.get('cat') ?? '';
  const filtro = FILTERS[params.get('filtro') ?? ''] ? (params.get('filtro') as string) : 'todos';
  const [shown, setShown] = useState(PAGE);
  const [bulk, setBulk] = useState<{ key: 'krece' | 'cashea'; on: boolean } | null>(null);
  const [bulkMsg, setBulkMsg] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  useEffect(() => {
    fetchAllProducts().then(setAll).catch((e: Error) => setError(e.message));
  }, []);

  function setParam(k: string, v: string) {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    setParams(n, { replace: true });
    setShown(PAGE);
  }

  const categories = useMemo(() => [...new Set((all ?? []).map((p) => p.category))].sort((a, b) => a.localeCompare(b, 'es')), [all]);
  const list = useMemo(() => {
    let l = (all ?? []).filter(FILTERS[filtro].fn);
    if (cat) l = l.filter((p) => p.category === cat);
    if (q) {
      const query = parseQuery(q);
      l = l.filter((p) => matches(p, query));
    }
    return l;
  }, [all, filtro, cat, q]);

  async function applyBulk() {
    if (!bulk || !all) return;
    const codes = list.map((p) => p.code);
    setBulkBusy(true);
    setBulkMsg('');
    try {
      await setFinancingBulk(codes, { [bulk.key]: bulk.on });
      const set = new Set(codes);
      setAll(all.map((p) => (set.has(p.code) ? { ...p, [bulk.key]: bulk.on } : p)));
      setBulkMsg(`Listo: ${bulk.key === 'krece' ? 'Krece' : 'Cashea'} ${bulk.on ? 'activado' : 'quitado'} en ${codes.length} productos.`);
    } catch (e) {
      setBulkMsg(`Error: ${(e as Error).message}`);
    } finally {
      setBulkBusy(false);
      setBulk(null);
    }
  }

  const used = all ? storageUsed(all) : 0;
  const pct = Math.min(100, (used / STORAGE_LIMIT_BYTES) * 100);
  const counts = useMemo(() => all && {
    total: all.length,
    sinImagen: all.filter((p) => p.images.length === 0).length,
    publicados: all.filter(FILTERS.publicados.fn).length,
    pausados: all.filter((p) => p.name_review).length,
  }, [all]);

  return (
    <section className="stack">
      <h1>Productos</h1>
      {error && <p className="aviso aviso-error">{error}</p>}
      {counts && (
        <div className="kpis">
          <div className="kpi"><b>{counts.total}</b>en total</div>
          <div className="kpi"><b>{counts.publicados}</b>publicados</div>
          <div className="kpi"><b>{counts.sinImagen}</b>sin imagen (ocultos)</div>
          <div className="kpi">
            <b>{(used / 1024 / 1024).toFixed(1)} MB</b>de 1 GB en imágenes
            <div className="barra" style={{ marginTop: 6 }}><span style={{ width: `${pct}%`, background: pct > 80 ? 'var(--error)' : undefined }} /></div>
          </div>
        </div>
      )}
      {!!counts?.pausados && filtro !== 'nombre-cambiado' && (
        <p className="aviso">
          {counts.pausados === 1 ? '1 producto está pausado' : `${counts.pausados} productos están pausados`} porque cambió de nombre en el Excel.{' '}
          <Link to="/admin/productos?filtro=nombre-cambiado" onClick={() => setShown(PAGE)}>Revisar fotos</Link>
        </p>
      )}
      {pct > 80 && <p className="aviso aviso-error">El espacio de imágenes está por encima del 80 %. Considera borrar imágenes de productos que ya no vendes.</p>}

      <FinancingSwitches />

      <div className="filtros">
        <input className="input buscar" type="search" placeholder="Buscar por nombre, código o marca…" aria-label="Buscar" value={q} onChange={(e) => setParam('q', e.target.value)} />
        <select className="input" aria-label="Categoría" value={cat} onChange={(e) => setParam('cat', e.target.value)}>
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" aria-label="Filtro" value={filtro} onChange={(e) => setParam('filtro', e.target.value === 'todos' ? '' : e.target.value)}>
          {Object.entries(FILTERS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
        </select>
      </div>

      {all && list.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            <span className="small muted">Krece / Cashea para los {list.length} productos de esta lista:</span>
            {(['krece', 'cashea'] as const).map((k) => [true, false].map((on) => (
              <button key={k + on} className="btn btn-secundario btn-chico" disabled={bulkBusy} onClick={() => { setBulk({ key: k, on }); setBulkMsg(''); }}>
                {on ? 'Activar' : 'Quitar'} {k === 'krece' ? 'Krece' : 'Cashea'}
              </button>
            )))}
          </div>
          {bulk && (
            <p className="aviso">
              ¿{bulk.on ? 'Activar' : 'Quitar'} {bulk.key === 'krece' ? 'Krece' : 'Cashea'} en {list.length} productos?{' '}
              <button className="btn btn-primario btn-chico" onClick={applyBulk} disabled={bulkBusy}>{bulkBusy ? 'Guardando…' : 'Sí, aplicar'}</button>{' '}
              <button className="btn btn-secundario btn-chico" onClick={() => setBulk(null)} disabled={bulkBusy}>Cancelar</button>
            </p>
          )}
          {bulkMsg && <p className={`aviso ${bulkMsg.startsWith('Error') ? 'aviso-error' : 'aviso-ok'}`} role="status">{bulkMsg}</p>}
        </div>
      )}
      {!all && !error && <p className="cargando">Cargando…</p>}
      {all && <p className="small muted">{list.length} productos</p>}
      <div className="tabla-wrap">
        <table className="tabla">
          <thead>
            <tr><th></th><th>Código</th><th>Nombre</th><th>Categoría</th><th className="num">Stock</th><th className="num">Divisa</th><th className="num">Transf.</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {list.slice(0, shown).map((p) => (
              <tr key={p.code}>
                <td>{p.images[0] ? <img src={thumbUrl(p.images[0])} alt="" loading="lazy" /> : <span className="small muted">—</span>}</td>
                <td><Link to={`/admin/productos/${encodeURIComponent(p.code)}`}>{p.code}</Link></td>
                <td><Link to={`/admin/productos/${encodeURIComponent(p.code)}`} style={{ color: 'inherit' }}>{p.name}</Link></td>
                <td>{p.category}</td>
                <td className="num">{Number(p.stock)}</td>
                <td className="num">{usd(p.price_offer)}</td>
                <td className="num">{usd(p.price_max)}</td>
                <td className="small">
                  {!p.visible ? 'Oculto' : p.images.length === 0 ? 'Falta imagen' : p.name_review ? 'Pausado: revisar fotos' : 'Publicado'}
                  {p.featured && ' · ★'}
                  {p.krece && ' · Krece'}
                  {p.cashea && ' · Cashea'}
                  {!p.in_last_upload && ' · no presente'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown < list.length && <button className="btn btn-secundario" onClick={() => setShown((s) => s + PAGE)}>Ver más</button>}
    </section>
  );
}
