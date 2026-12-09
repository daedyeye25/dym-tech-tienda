import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAllProducts } from '../../lib/admin';
import { approveDraft, fetchPendingDrafts, setDraftStatus, specsToText, textToSpecs, type Draft } from '../../lib/drafts';
import { usd } from '../../lib/format';
import { thumbUrl } from '../../lib/images';
import type { Product } from '../../lib/types';

const PAGE = 20;

interface Edit {
  brand: string;
  description: string;
  specs: string;
  urls: string[];
}

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
};

/** Bandeja de contenido generado automáticamente: nada se publica hasta aprobarlo aquí. */
export default function Review() {
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [products, setProducts] = useState<Map<string, Product>>(new Map());
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [status, setStatus] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [soloStock, setSoloStock] = useState(true);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchPendingDrafts(), fetchAllProducts()])
      .then(([d, ps]) => {
        const map = new Map(ps.map((p) => [p.code, p]));
        setProducts(map);
        setDrafts(d.filter((x) => map.has(x.code)));
        const e: Record<string, Edit> = {};
        for (const x of d) {
          const p = map.get(x.code);
          e[x.code] = {
            brand: p?.brand || x.brand,
            description: x.description || p?.description || '',
            specs: specsToText(x.specs.length ? x.specs : p?.specs ?? []),
            urls: [...x.image_urls],
          };
        }
        setEdits(e);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const categories = useMemo(() => [...new Set((drafts ?? []).map((d) => products.get(d.code)?.category ?? ''))].filter(Boolean).sort(), [drafts, products]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (drafts ?? []).filter((d) => {
      if (status[d.code]?.startsWith('✓') || status[d.code] === 'Rechazado') return true; // se queda a la vista hasta cambiar de página
      const p = products.get(d.code);
      if (!p) return false;
      if (cat && p.category !== cat) return false;
      if (soloStock && p.stock <= 0) return false;
      if (t && !p.name.toLowerCase().includes(t) && !p.code.includes(t)) return false;
      return true;
    });
  }, [drafts, products, cat, q, soloStock, status]);
  const pending = list.filter((d) => !status[d.code]);
  const shown = list.slice(page * PAGE, page * PAGE + PAGE);
  const pages = Math.max(1, Math.ceil(list.length / PAGE));

  const setEdit = (code: string, patch: Partial<Edit>) => setEdits((e) => ({ ...e, [code]: { ...e[code], ...patch } }));
  const toggleSel = (code: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(code)) n.delete(code);
      else n.add(code);
      return n;
    });

  async function approve(code: string) {
    const p = products.get(code);
    const e = edits[code];
    if (!p || !e) return;
    setStatus((s) => ({ ...s, [code]: 'Publicando…' }));
    try {
      const updated = await approveDraft(p, { brand: e.brand, description: e.description, specs: textToSpecs(e.specs), urls: e.urls });
      setProducts((m) => new Map(m).set(code, updated));
      setStatus((s) => ({ ...s, [code]: '✓ Aprobado y publicado' }));
    } catch (err) {
      setStatus((s) => ({ ...s, [code]: `Error: ${(err as Error).message}` }));
    }
  }

  async function reject(code: string) {
    try {
      await setDraftStatus(code, 'rechazado');
      setStatus((s) => ({ ...s, [code]: 'Rechazado' }));
    } catch (err) {
      setStatus((s) => ({ ...s, [code]: `Error: ${(err as Error).message}` }));
    }
  }

  async function approveSelected() {
    setBusy(true);
    for (const code of [...selected]) if (!status[code]?.startsWith('✓')) await approve(code);
    setSelected(new Set());
    setBusy(false);
  }

  function goPage(n: number) {
    // Al cambiar de página se quitan de la lista los ya revisados.
    setDrafts((d) => (d ?? []).filter((x) => !status[x.code]?.startsWith('✓') && status[x.code] !== 'Rechazado'));
    setStatus((s) => Object.fromEntries(Object.entries(s).filter(([, v]) => v.startsWith('Error'))));
    setPage(n);
    window.scrollTo(0, 0);
  }

  return (
    <section className="stack">
      <h1>Por revisar</h1>
      <div className="aviso aviso-ia">
        <b>🤖 Contenido generado automáticamente.</b> Las fotos se buscaron en internet y la marca, la descripción y las características las escribió una IA. Puede haber errores:
        revisa que la foto sea del producto exacto (modelo, color, capacidad) y corrige lo que haga falta. <b>Nada se publica hasta que lo apruebes.</b>
      </div>

      {error && <p className="aviso aviso-error">{error}</p>}
      {!drafts && !error && <p className="cargando">Cargando…</p>}
      {drafts && (
        <>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
            <input className="input" type="search" placeholder="Buscar por nombre o código…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} style={{ maxWidth: 280 }} />
            <select className="input" value={cat} onChange={(e) => { setCat(e.target.value); setPage(0); }} style={{ maxWidth: 240 }}>
              <option value="">Todas las categorías</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <label className="small row" style={{ gap: 6 }}>
              <input type="checkbox" checked={soloStock} onChange={(e) => { setSoloStock(e.target.checked); setPage(0); }} /> Solo con existencia
            </label>
          </div>
          <p className="small muted">{pending.length} por revisar con estos filtros ({drafts.length} en total).</p>
          {list.length === 0 && <p className="aviso">No hay nada por revisar con estos filtros.</p>}

          {shown.length > 0 && (
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => setSelected(new Set(shown.filter((d) => !status[d.code]).map((d) => d.code)))}>Marcar los de esta página</button>
              <button type="button" className="btn btn-primario btn-chico" disabled={busy || selected.size === 0} onClick={approveSelected}>
                {busy ? 'Publicando…' : `Aprobar marcados (${selected.size})`}
              </button>
            </div>
          )}

          <div className="revision-lista">
            {shown.map((d) => {
              const p = products.get(d.code)!;
              const e = edits[d.code];
              const st = status[d.code];
              const done = st?.startsWith('✓') || st === 'Rechazado';
              return (
                <article key={d.code} className={`revision${done ? ' revision-hecha' : ''}`}>
                  <header className="revision-cab">
                    <label className="row" style={{ gap: 8 }}>
                      <input type="checkbox" disabled={done} checked={selected.has(d.code)} onChange={() => toggleSel(d.code)} />
                      <span><b>{p.name}</b><br /><span className="small muted">Cód. <Link to={`/admin/productos/${encodeURIComponent(p.code)}`}>{p.code}</Link> · {p.category} · Existencia {p.stock} · {usd(Number(p.price_max ?? p.price_offer ?? 0))}</span></span>
                    </label>
                    <span className="etiqueta-ia">🤖 Generado automáticamente</span>
                  </header>

                  <div className="revision-fotos">
                    {p.images.map((img) => <figure key={img.id} className="revision-foto actual"><img src={thumbUrl(img)} alt="" /><figcaption>Ya publicada</figcaption></figure>)}
                    {d.image_urls.map((u, i) => {
                      const on = e.urls.includes(u);
                      return (
                        <label key={u} className={`revision-foto${on ? ' elegida' : ''}`}>
                          <img src={u} alt={`Foto sugerida ${i + 1}`} loading="lazy" />
                          <span className="small"><input type="checkbox" disabled={done} checked={on} onChange={() => setEdit(d.code, { urls: on ? e.urls.filter((x) => x !== u) : d.image_urls.filter((x) => x === u || e.urls.includes(x)) })} /> Usar</span>
                        </label>
                      );
                    })}
                  </div>

                  <div className="revision-campos">
                    <label className="campo">Marca<input className="input" value={e.brand} disabled={done} onChange={(ev) => setEdit(d.code, { brand: ev.target.value })} /></label>
                    <label className="campo">Descripción<textarea className="input" rows={4} value={e.description} disabled={done} onChange={(ev) => setEdit(d.code, { description: ev.target.value })} /></label>
                    <label className="campo">Características <span className="small muted">(una por línea: Nombre: valor)</span><textarea className="input" rows={4} value={e.specs} disabled={done} onChange={(ev) => setEdit(d.code, { specs: ev.target.value })} /></label>
                  </div>
                  {d.sources.length > 0 && (
                    <p className="small muted">Fuentes: {d.sources.map((s, i) => <span key={s}>{i > 0 && ' · '}<a href={s} target="_blank" rel="noopener noreferrer">{hostOf(s)}</a></span>)}</p>
                  )}
                  <div className="row" style={{ gap: 8 }}>
                    <button type="button" className="btn btn-primario btn-chico" disabled={done || st === 'Publicando…'} onClick={() => approve(d.code)}>Aprobar y publicar</button>
                    <button type="button" className="btn btn-secundario btn-chico" disabled={done || st === 'Publicando…'} onClick={() => reject(d.code)}>Rechazar</button>
                    {st && <span className={`small${st.startsWith('Error') ? ' texto-error' : ''}`} role="status">{st}</span>}
                  </div>
                </article>
              );
            })}
          </div>

          {pages > 1 && (
            <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
              <button type="button" className="btn btn-secundario btn-chico" disabled={page === 0} onClick={() => goPage(page - 1)}>← Anterior</button>
              <span className="small">Página {page + 1} de {pages}</span>
              <button type="button" className="btn btn-secundario btn-chico" disabled={page >= pages - 1} onClick={() => goPage(page + 1)}>Siguiente →</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
