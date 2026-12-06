import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAllProducts, saveVariantGroup } from '../../lib/admin';
import { isSoldOut } from '../../lib/format';
import type { Product } from '../../lib/types';
import { byLabel, findCandidates, suggestLabels } from '../../lib/variants';
import { parseCodes } from './SameImage';

interface Member {
  code: string;
  name: string;
  label: string;
  note: string; // aviso: sin fotos, oculto, agotado, de otro grupo...
}

/** Agrupa productos casi iguales para que la tienda muestre una sola tarjeta con botones de variante. */
export default function Variants() {
  const [all, setAll] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const [codesText, setCodesText] = useState('');
  const [form, setForm] = useState<{ group: string; original: string[]; members: Member[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [showAll, setShowAll] = useState(false);

  const load = () => fetchAllProducts().then(setAll).catch((e: Error) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const byCode = useMemo(() => new Map((all ?? []).map((p) => [p.code, p])), [all]);
  const groups = useMemo(() => {
    const m = new Map<string, Product[]>();
    for (const p of all ?? []) if (p.variant_group) m.set(p.variant_group, [...(m.get(p.variant_group) ?? []), p]);
    return [...m.entries()].map(([g, l]) => [g, l.sort(byLabel)] as const).sort((a, b) => a[1][0].name.localeCompare(b[1][0].name, 'es'));
  }, [all]);
  const candidates = useMemo(() => findCandidates(all ?? []), [all]);

  function noteFor(p: Product, group: string) {
    const n: string[] = [];
    if (p.variant_group && p.variant_group !== group) n.push('estaba en otro grupo');
    if (!p.images.length) n.push('sin fotos');
    if (!p.visible) n.push('oculto');
    if (isSoldOut(p.stock)) n.push('agotado');
    return n.join(', ');
  }

  function open(codes: string[], group?: string) {
    setMsg('');
    const found = codes.map((c) => byCode.get(c)).filter((p): p is Product => !!p);
    const missing = codes.filter((c) => !byCode.has(c));
    if (missing.length) setMsg(`No existen: ${missing.join(', ')}`);
    if (!found.length) return setForm(null);
    const g = group ?? found.find((p) => p.variant_group)?.variant_group ?? `g-${found.map((p) => p.code).sort()[0]}`;
    const suggested = suggestLabels(found.map((p) => p.name));
    setForm({
      group: g,
      original: group ? found.map((p) => p.code) : [],
      members: found.map((p, i) => ({ code: p.code, name: p.name, label: p.variant_group === g && p.variant_label ? p.variant_label : suggested[i], note: noteFor(p, g) })),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function save() {
    if (!form) return;
    setBusy(true);
    try {
      const keep = form.members.length >= 2 ? form.members : [];
      const removed = [...new Set([...form.original, ...form.members.map((m) => m.code)])].filter((c) => !keep.some((m) => m.code === c));
      await saveVariantGroup(form.group, keep, removed);
      setMsg(keep.length ? `Grupo guardado con ${keep.length} variantes.` : 'Grupo deshecho.');
      setForm(null);
      setCodesText('');
      await load();
    } catch (e) {
      setMsg(`Error: ${(e as Error).message}`);
    }
    setBusy(false);
  }

  if (error) return <p className="aviso aviso-error">{error}</p>;
  if (!all) return <p className="cargando">Cargando…</p>;

  const setMember = (i: number, patch: Partial<Member>) =>
    setForm((f) => f && { ...f, members: f.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) });

  return (
    <section className="stack">
      <h1>Variantes</h1>
      <p className="muted">
        Agrupa productos que son casi iguales (cambia la capacidad, el color, la marca…). En la tienda salen en una sola tarjeta y, en la página del producto, con botones para escoger la opción. Cada variante mantiene su código, precio, stock y fotos.
      </p>

      {msg && <p className={`aviso${msg.startsWith('Error') ? ' aviso-error' : ''}`} role="status">{msg}</p>}

      {form ? (
        <div className="stack caja-precios">
          <h2>{form.original.length ? 'Editar grupo' : 'Nuevo grupo'}</h2>
          <p className="small muted" style={{ margin: 0 }}>Escribe el texto de cada botón. Te sugerimos lo que cambia en el nombre.</p>
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Código</th><th>Nombre</th><th>Texto del botón</th><th /></tr></thead>
              <tbody>
                {form.members.map((m, i) => (
                  <tr key={m.code}>
                    <td>{m.code}</td>
                    <td>{m.name}{m.note && <div className="small" style={{ color: 'var(--error)' }}>{m.note}</div>}</td>
                    <td><input className="input" value={m.label} maxLength={40} onChange={(e) => setMember(i, { label: e.target.value })} aria-label={`Texto del botón para ${m.code}`} /></td>
                    <td><button type="button" className="btn btn-secundario btn-chico" onClick={() => setForm((f) => f && { ...f, members: f.members.filter((_, j) => j !== i) })}>Quitar</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {form.members.length < 2 && <p className="small" style={{ color: 'var(--error)' }}>Un grupo necesita al menos 2 productos. Si guardas así, el grupo se deshace.</p>}
          <div className="row">
            <button type="button" className="btn btn-primario" disabled={busy || form.members.some((m) => !m.label.trim())} onClick={save}>
              {busy ? 'Guardando…' : form.members.length >= 2 ? 'Guardar grupo' : 'Deshacer grupo'}
            </button>
            <button type="button" className="btn btn-secundario" disabled={busy} onClick={() => setForm(null)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div className="stack">
          <label style={{ display: 'grid', gap: 6 }}>
            <span>Códigos a agrupar</span>
            <textarea className="input" rows={2} placeholder="01005, 01007, 01008" value={codesText} onChange={(e) => setCodesText(e.target.value)} />
          </label>
          <div><button type="button" className="btn btn-primario" disabled={parseCodes(codesText).length < 2} onClick={() => open(parseCodes(codesText))}>Agrupar</button></div>
        </div>
      )}

      <h2 style={{ marginTop: 28 }}>Sugerencias ({candidates.length})</h2>
      <p className="small muted" style={{ margin: 0 }}>Productos sueltos de la misma categoría cuyo nombre cambia en una sola palabra. Revisa y toca "Agrupar".</p>
      {candidates.length === 0 ? (
        <p className="small muted">No hay sugerencias.</p>
      ) : (
        <div className="tabla-wrap">
          <table className="tabla">
            <tbody>
              {(showAll ? candidates : candidates.slice(0, 30)).map((g) => (
                <tr key={g[0].code}>
                  <td>{g.map((p) => <div key={p.code}><span className="muted">{p.code}</span> {p.name}</div>)}</td>
                  <td style={{ width: 1 }}><button type="button" className="btn btn-secundario btn-chico" onClick={() => open(g.map((p) => p.code))}>Agrupar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!showAll && candidates.length > 30 && <div><button type="button" className="btn btn-secundario btn-chico" onClick={() => setShowAll(true)}>Ver las {candidates.length}</button></div>}

      <h2 style={{ marginTop: 28 }}>Grupos creados ({groups.length})</h2>
      {groups.length === 0 ? (
        <p className="small muted">Todavía no hay grupos.</p>
      ) : (
        <div className="tabla-wrap">
          <table className="tabla">
            <tbody>
              {groups.map(([g, l]) => (
                <tr key={g}>
                  <td>
                    {l.map((p) => (
                      <div key={p.code}><Link to={`/admin/productos/${encodeURIComponent(p.code)}`}>{p.code}</Link> <b>{p.variant_label}</b> <span className="muted small">{p.name}</span></div>
                    ))}
                  </td>
                  <td style={{ width: 1 }}><button type="button" className="btn btn-secundario btn-chico" onClick={() => open(l.map((p) => p.code), g)}>Editar</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
