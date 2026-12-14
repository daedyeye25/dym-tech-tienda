// Pestaña "Utilidad" (solo admin): costo, precio, utilidad y margen por producto.
// El costo es confidencial: viene de la tabla privada product_costs (RLS solo admin)
// y solo vive en la memoria de esta página.

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { fetchAllProducts, fetchCosts } from '../../lib/admin';
import { normBrand } from '../../lib/filters';
import { usd } from '../../lib/format';
import { profitOf, totalsOf, type Profit as ProfitData } from '../../lib/profit';
import { matches, parseQuery } from '../../lib/search';
import type { Product } from '../../lib/types';

type Row = Product & ProfitData;

const FILTERS: Record<string, { label: string; fn: (r: Row, min: number) => boolean }> = {
  todos: { label: 'Todos', fn: () => true },
  perdida: { label: 'Con pérdida (precio menor al costo)', fn: (r) => r.profit !== null && r.profit < 0 },
  'margen-bajo': { label: 'Margen bajo (menor al mínimo)', fn: (r, min) => r.margin !== null && r.margin < min },
  'margen-alto': { label: 'Margen igual o mayor al mínimo', fn: (r, min) => r.margin !== null && r.margin >= min },
  'divisa-perdida': { label: 'Pérdida con precio divisa', fn: (r) => r.profitOffer !== null && r.profitOffer < 0 },
  'costo-cero': { label: '⚠ Costo en cero (corregir)', fn: (r) => r.zeroCost },
  'sin-costo': { label: 'Sin costo cargado', fn: (r) => r.cost === null },
};

const SORTS: Record<string, { label: string; fn: (a: Row, b: Row) => number }> = {
  'margen-asc': { label: 'Margen: menor primero', fn: (a, b) => nz(a.margin, Infinity) - nz(b.margin, Infinity) },
  'margen-desc': { label: 'Margen: mayor primero', fn: (a, b) => nz(b.margin, -Infinity) - nz(a.margin, -Infinity) },
  'utilidad-desc': { label: 'Utilidad por unidad: mayor primero', fn: (a, b) => nz(b.profit, -Infinity) - nz(a.profit, -Infinity) },
  'stock-desc': { label: 'Utilidad del inventario: mayor primero', fn: (a, b) => stockProfit(b) - stockProfit(a) },
  nombre: { label: 'Nombre', fn: (a, b) => a.name.localeCompare(b.name, 'es') },
};

function nz(n: number | null, fallback: number) {
  return n === null ? fallback : n;
}
const stockProfit = (r: Row) => (r.profit === null ? -Infinity : r.profit * r.units);
const pct = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('es-VE', { maximumFractionDigits: 1 })} %`);
const money = (n: number) => `$${n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Costo con hasta 4 decimales (3.2500 -> $3.25, 3.1234 -> $3.1234). */
const costText = (n: number | null) => (n === null ? '—' : `$${n.toFixed(4).replace(/0{1,2}$/, '')}`);

const PAGE = 100;

export default function Profit() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [lastCost, setLastCost] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const cat = params.get('cat') ?? '';
  const marca = params.get('marca') ?? '';
  const stock = params.get('stock') ?? 'con';
  const filtro = FILTERS[params.get('filtro') ?? ''] ? (params.get('filtro') as string) : 'todos';
  const orden = SORTS[params.get('orden') ?? ''] ? (params.get('orden') as string) : 'margen-asc';
  const min = Number(params.get('min') ?? 20) || 0;
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    Promise.all([fetchAllProducts(), fetchCosts()])
      .then(([products, costs]) => {
        let last: string | null = null;
        for (const c of costs.values()) if (!last || c.updated_at > last) last = c.updated_at;
        setLastCost(last);
        setRows(products.map((p) => ({ ...p, ...profitOf({ ...p, cost: costs.get(p.code)?.cost ?? null }) })));
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  function setParam(k: string, v: string) {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    setParams(n, { replace: true });
    setShown(PAGE);
  }

  const categories = useMemo(() => [...new Set((rows ?? []).map((p) => p.category))].sort((a, b) => a.localeCompare(b, 'es')), [rows]);
  const brands = useMemo(() => [...new Set((rows ?? []).map((p) => normBrand(p.brand) || 'Otras marcas'))].sort((a, b) => a.localeCompare(b, 'es')), [rows]);

  const list = useMemo(() => {
    let l = (rows ?? []).filter((r) => FILTERS[filtro].fn(r, min));
    if (stock === 'con') l = l.filter((r) => r.units > 0);
    if (stock === 'sin') l = l.filter((r) => r.units <= 0);
    if (cat) l = l.filter((r) => r.category === cat);
    if (marca) l = l.filter((r) => (normBrand(r.brand) || 'Otras marcas') === marca);
    if (q) {
      const query = parseQuery(q);
      l = l.filter((r) => matches(r, query));
    }
    return [...l].sort(SORTS[orden].fn);
  }, [rows, filtro, min, stock, cat, marca, q, orden]);

  const totals = useMemo(() => totalsOf(list), [list]);
  const allTotals = useMemo(() => rows && totalsOf(rows), [rows]);
  const sinCosto = rows ? rows.length - (allTotals?.withCost ?? 0) : 0;

  return (
    <section className="stack">
      <h1>Utilidad</h1>
      <p className="small muted">
        Solo tú ves esta pestaña. El costo sale de la columna "Costo Unitario" del Excel y se guarda en una tabla privada que la tienda no puede leer.
        Utilidad = precio − costo. Margen = utilidad ÷ precio.
        {lastCost && <> Costos actualizados el {new Date(lastCost).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' })}.</>}
      </p>
      {error && <p className="aviso aviso-error">{error}</p>}
      {rows && allTotals && allTotals.withCost === 0 && (
        <p className="aviso">Todavía no hay costos guardados. Se llenan solos en la próxima carga del Excel (pestaña Cargar Excel).</p>
      )}
      {rows && allTotals && allTotals.zeroCost > 0 && filtro !== 'costo-cero' && (
        <p className="aviso aviso-error" role="alert">
          <b>⚠ {allTotals.zeroCost === 1 ? '1 producto tiene' : `${allTotals.zeroCost} productos tienen`} el costo en cero</b> en el Excel. Corrígelo en tu sistema y vuelve a cargar el Excel; mientras tanto su utilidad y margen no son reales.{' '}
          <button type="button" className="btn btn-secundario btn-chico" onClick={() => setParam('filtro', 'costo-cero')}>Ver cuáles</button>
        </p>
      )}
      {rows && allTotals && allTotals.withCost > 0 && sinCosto > 0 && (
        <p className="small muted">{sinCosto} productos no tienen costo (no venían con Costo Unitario en el último Excel).</p>
      )}

      <div className="filtros">
        <input className="input buscar" type="search" placeholder="Buscar por nombre, código o marca…" aria-label="Buscar" value={q} onChange={(e) => setParam('q', e.target.value)} />
        <select className="input" aria-label="Categoría" value={cat} onChange={(e) => setParam('cat', e.target.value)}>
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" aria-label="Marca" value={marca} onChange={(e) => setParam('marca', e.target.value)}>
          <option value="">Todas las marcas</option>
          {brands.map((b) => <option key={b}>{b}</option>)}
        </select>
        <select className="input" aria-label="Existencia" value={stock} onChange={(e) => setParam('stock', e.target.value === 'con' ? '' : e.target.value)}>
          <option value="con">Con existencia</option>
          <option value="sin">Agotados</option>
          <option value="todos">Con y sin existencia</option>
        </select>
        <select className="input" aria-label="Filtro" value={filtro} onChange={(e) => setParam('filtro', e.target.value === 'todos' ? '' : e.target.value)}>
          {Object.entries(FILTERS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
        </select>
        <label className="row small" style={{ gap: 6 }}>
          Margen mínimo
          <input className="input" type="number" min={0} max={100} step={1} style={{ width: 80 }} aria-label="Margen mínimo en %" value={min} onChange={(e) => setParam('min', e.target.value === '20' ? '' : e.target.value)} />
          %
        </label>
        <select className="input" aria-label="Ordenar" value={orden} onChange={(e) => setParam('orden', e.target.value === 'margen-asc' ? '' : e.target.value)}>
          {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
        </select>
      </div>

      {rows && (
        <>
          <p className="small muted">Totales de la lista filtrada ({list.length} productos, {totals.withCost} con costo). El inventario cuenta solo las unidades en existencia.</p>
          <div className="kpis">
            <div className="kpi"><b>{money(totals.stockCost)}</b>inventario a costo</div>
            <div className="kpi"><b>{money(totals.stockPrice)}</b>inventario a precio transferencia</div>
            <div className="kpi"><b>{money(totals.stockProfit)}</b>utilidad del inventario (transferencia) · {pct(totals.stockMargin)}</div>
            <div className="kpi"><b>{money(totals.stockProfitOffer)}</b>utilidad del inventario (divisa)</div>
            <div className="kpi"><b>{pct(totals.avgMargin)}</b>margen promedio por producto (sin los de costo en cero)</div>
            <div className="kpi"><b>{totals.losses}</b>con pérdida (transferencia)</div>
            <div className="kpi"><b style={totals.zeroCost ? { color: 'var(--error)' } : undefined}>{totals.zeroCost}</b>⚠ con costo en cero (corregir)</div>
            <div className="kpi"><b>{list.filter((r) => r.margin !== null && r.margin < min).length}</b>con margen menor a {min} %</div>
          </div>
        </>
      )}

      {!rows && !error && <p className="cargando">Cargando…</p>}
      <div className="tabla-wrap">
        <table className="tabla">
          <thead>
            <tr>
              <th>Código</th><th>Nombre</th><th>Categoría</th><th className="num">Stock</th>
              <th className="num">Costo</th><th className="num">Transf.</th><th className="num">Utilidad</th><th className="num">Margen</th>
              <th className="num">Divisa</th><th className="num">Util. divisa</th><th className="num">Util. inventario</th>
            </tr>
          </thead>
          <tbody>
            {list.slice(0, shown).map((r) => (
              <tr key={r.code} style={r.zeroCost ? { background: 'rgba(220, 38, 38, 0.08)' } : undefined}>
                <td><Link to={`/admin/productos/${encodeURIComponent(r.code)}`}>{r.code}</Link></td>
                <td>{r.name}</td>
                <td className="small">{r.category}</td>
                <td className="num">{Number(r.stock)}</td>
                <td className="num">
                  {costText(r.cost)}
                  {r.zeroCost && <span className="small" style={{ display: 'block', color: 'var(--error)', fontWeight: 600 }} title="El Excel trae Costo Unitario en cero: corrígelo">⚠ Corregir</span>}
                </td>
                <td className="num">{usd(r.price_max)}</td>
                <td className="num" style={tone(r.profit)}>{usd(r.profit)}</td>
                <td className="num" style={r.margin !== null && r.margin < min ? { color: 'var(--error)', fontWeight: 600 } : undefined}>{r.zeroCost ? '—' : pct(r.margin)}</td>
                <td className="num">{usd(r.price_offer)}</td>
                <td className="num" style={tone(r.profitOffer)}>{usd(r.profitOffer)}{r.marginOffer !== null && <span className="small muted"> · {pct(r.marginOffer)}</span>}</td>
                <td className="num">{r.profit === null || r.units <= 0 ? '—' : money(r.profit * r.units)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown < list.length && <button className="btn btn-secundario" onClick={() => setShown((s) => s + PAGE)}>Ver más</button>}
    </section>
  );
}

function tone(n: number | null) {
  return n !== null && n < 0 ? { color: 'var(--error)', fontWeight: 600 } : undefined;
}
