import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchAllProducts, saveVariantGroup, updateProduct } from '../../lib/admin';
import { MAX_IMAGES, compressImage, copyImages, deleteProductImage, thumbUrl, uploadCompressed } from '../../lib/images';
import { isSoldOut } from '../../lib/format';
import type { Product, ProductImage } from '../../lib/types';
import { byLabel, findCandidates, suggestGroupName, suggestLabels } from '../../lib/variants';
import { parseCodes } from './SameImage';

type PhotoMode = 'nada' | 'copiar' | 'subir';

interface Form {
  group: string;
  name: string;
  original: string[]; // códigos que ya estaban en el grupo (para sacar los que se quiten)
  members: Member[];
  photoMode: PhotoMode;
  photoFrom: string; // código del que se copian las fotos
  photoFile: File | null;
  replacePhotos: boolean;
  sameDescription: boolean;
  description: string;
  groupImage: ProductImage | null; // imagen actual del grupo (la de la tarjeta del catálogo)
  originalGroupImage: ProductImage | null;
  groupFrom: string; // código de la variante cuya foto se usará como imagen del grupo
  groupFile: File | null; // o una imagen subida ahora
}

const GROUP_FOLDER = 'grupos';

interface Member {
  code: string;
  name: string;
  label: string;
  note: string; // aviso: sin fotos, oculto, agotado, de otro grupo...
}

function GroupPreview({ form, byCode }: { form: Form; byCode: Map<string, Product> }) {
  const url = useMemo(() => (form.groupFile ? URL.createObjectURL(form.groupFile) : ''), [form.groupFile]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const from = form.groupFrom ? byCode.get(form.groupFrom)?.images[0] : null;
  const src = url || (from ? thumbUrl(from) : form.groupImage ? thumbUrl(form.groupImage) : '');
  return src ? <img src={src} alt="Imagen del grupo" /> : null;
}

/** Agrupa productos casi iguales para que la tienda muestre una sola tarjeta con botones de variante. */
export default function Variants() {
  const [all, setAll] = useState<Product[] | null>(null);
  const [error, setError] = useState('');
  const [codesText, setCodesText] = useState('');
  const [form, setForm] = useState<Form | null>(null);
  const [addCode, setAddCode] = useState('');
  const [progress, setProgress] = useState('');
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
    const withPhotos = found.find((p) => p.images.length);
    setForm({
      group: g,
      name: found.find((p) => p.variant_group === g && p.variant_name)?.variant_name || suggestGroupName(found.map((p) => p.name)),
      original: group ? found.map((p) => p.code) : [],
      members: found.map((p, i) => ({ code: p.code, name: p.name, label: p.variant_group === g && p.variant_label ? p.variant_label : suggested[i], note: noteFor(p, g) })),
      photoMode: 'nada',
      photoFrom: withPhotos?.code ?? '',
      photoFile: null,
      replacePhotos: false,
      sameDescription: false,
      description: found.find((p) => p.description.trim())?.description ?? '',
      groupImage: found.find((p) => p.variant_group === g && p.variant_image)?.variant_image ?? null,
      originalGroupImage: found.find((p) => p.variant_group === g && p.variant_image)?.variant_image ?? null,
      groupFrom: '',
      groupFile: null,
    });
    setAddCode('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Agrega uno o varios códigos al grupo que se está editando. */
  function addMembers() {
    if (!form) return;
    const codes = parseCodes(addCode).filter((c) => !form.members.some((m) => m.code === c));
    const missing = codes.filter((c) => !byCode.has(c));
    const found = codes.map((c) => byCode.get(c)).filter((p): p is Product => !!p);
    setMsg(missing.length ? `No existen: ${missing.join(', ')}` : '');
    if (!found.length) return;
    const names = [...form.members.map((m) => m.name), ...found.map((p) => p.name)];
    const labels = suggestLabels(names).slice(form.members.length);
    setForm({ ...form, members: [...form.members, ...found.map((p, i) => ({ code: p.code, name: p.name, label: labels[i], note: noteFor(p, form.group) }))] });
    setAddCode('');
  }

  /** Fotos y descripción iguales para todo el grupo, según lo elegido. */
  async function applyShared(f: Form, keep: Member[]) {
    const products = keep.map((m) => byCode.get(m.code)).filter((p): p is Product => !!p);
    if (f.photoMode !== 'nada') {
      const source = f.photoMode === 'copiar' ? byCode.get(f.photoFrom) : null;
      const compressed = f.photoMode === 'subir' && f.photoFile ? await compressImage(f.photoFile) : null;
      for (const [i, p] of products.entries()) {
        if (source && p.code === source.code) continue;
        if (!f.replacePhotos && p.images.length && f.photoMode === 'copiar') continue;
        setProgress(`Fotos: ${i + 1} de ${products.length}…`);
        const fresh = source ? await copyImages(p.code, source.images) : compressed ? [await uploadCompressed(p.code, compressed)] : [];
        const images = f.replacePhotos ? fresh : [...p.images, ...fresh].slice(0, MAX_IMAGES);
        await updateProduct(p.code, { images, ...(p.name_review ? { name_review: false, previous_name: null } : {}) });
        if (f.replacePhotos) for (const old of p.images) await deleteProductImage(old).catch(() => undefined);
        // Si no cupo alguna foto nueva, se borra su archivo para no ocupar espacio.
        for (const extra of fresh.filter((x) => !images.some((y) => y.id === x.id))) await deleteProductImage(extra).catch(() => undefined);
      }
    }
    if (f.sameDescription) {
      for (const [i, p] of products.entries()) {
        setProgress(`Descripción: ${i + 1} de ${products.length}…`);
        await updateProduct(p.code, { description: f.description.trim() });
      }
    }
    setProgress('');
  }

  async function save() {
    if (!form) return;
    setBusy(true);
    try {
      const keep = form.members.length >= 2 ? form.members : [];
      const removed = [...new Set([...form.original, ...form.members.map((m) => m.code)])].filter((c) => !keep.some((m) => m.code === c));
      // Imagen del grupo: una subida ahora, la foto de una variante (se copia) o la que ya tenía.
      let groupImage: ProductImage | null = keep.length ? form.groupImage : null;
      if (keep.length && form.groupFile) {
        setProgress('Imagen del grupo…');
        groupImage = await uploadCompressed(GROUP_FOLDER, await compressImage(form.groupFile));
      } else if (keep.length && form.groupFrom) {
        setProgress('Imagen del grupo…');
        const src = byCode.get(form.groupFrom)?.images[0];
        if (src) [groupImage] = await copyImages(GROUP_FOLDER, [src]);
      }
      await saveVariantGroup(form.group, form.name, keep, removed, groupImage);
      const old = form.originalGroupImage;
      if (old && old.thumb !== groupImage?.thumb && old.thumb.startsWith(`${GROUP_FOLDER}/`)) await deleteProductImage(old).catch(() => undefined);
      if (keep.length) await applyShared(form, keep);
      setMsg(keep.length ? `Grupo "${form.name}" guardado con ${keep.length} variantes.` : 'Grupo deshecho.');
      setForm(null);
      setCodesText('');
      await load();
    } catch (e) {
      setMsg(`Error: ${(e as Error).message}`);
      setProgress('');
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
          <label style={{ display: 'grid', gap: 6 }}>
            <span><b>Nombre del grupo</b> <span className="small muted">(es el nombre que se ve en la tienda)</span></span>
            <input className="input" value={form.name} maxLength={120} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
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
          <div className="row" style={{ gap: 8 }}>
            <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Agregar códigos: 01020, 01021" value={addCode} onChange={(e) => setAddCode(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addMembers(); } }} aria-label="Agregar códigos al grupo" />
            <button type="button" className="btn btn-secundario" disabled={!parseCodes(addCode).length} onClick={addMembers}>Agregar al grupo</button>
          </div>

          <fieldset className="stack" style={{ border: '1px solid var(--borde)', borderRadius: 10, padding: 12 }}>
            <legend className="small"><b>Imagen del grupo</b></legend>
            <p className="small muted" style={{ margin: 0 }}>Es la que se ve en la tarjeta del catálogo y de la portada. Al escoger una variante en la página del producto, se muestra la imagen de esa variante. Sin imagen del grupo, la tarjeta usa la foto de la primera variante.</p>
            <div className="banner-foto-opciones">
              {(form.groupFile || form.groupFrom || form.groupImage) ? (
                <GroupPreview form={form} byCode={byCode} />
              ) : <span className="small muted">Sin imagen del grupo.</span>}
              <label className="btn btn-secundario btn-chico">
                Subir imagen
                <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setForm({ ...form, groupFile: f, groupFrom: '' }); e.target.value = ''; }} />
              </label>
              {(form.groupFile || form.groupFrom || form.groupImage) && <button type="button" className="btn btn-secundario btn-chico" onClick={() => setForm({ ...form, groupFile: null, groupFrom: '', groupImage: null })}>Quitar</button>}
            </div>
            <label className="row small">
              O usar la foto de
              <select className="input" style={{ width: 'auto' }} value={form.groupFrom} onChange={(e) => setForm({ ...form, groupFrom: e.target.value, groupFile: null })}>
                <option value="">— elegir variante —</option>
                {form.members.filter((m) => byCode.get(m.code)?.images.length).map((m) => <option key={m.code} value={m.code}>{m.label || m.code} · {m.code}</option>)}
              </select>
            </label>
          </fieldset>

          <fieldset className="stack" style={{ border: '1px solid var(--borde)', borderRadius: 10, padding: 12 }}>
            <legend className="small"><b>Fotos de las variantes</b></legend>
            <label className="row small"><input type="radio" checked={form.photoMode === 'nada'} onChange={() => setForm({ ...form, photoMode: 'nada' })} /> Cada uno mantiene sus fotos</label>
            <label className="row small">
              <input type="radio" checked={form.photoMode === 'copiar'} onChange={() => setForm({ ...form, photoMode: 'copiar' })} /> Usar las fotos de
              <select className="input" style={{ width: 'auto' }} value={form.photoFrom} onChange={(e) => setForm({ ...form, photoMode: 'copiar', photoFrom: e.target.value })}>
                {form.members.filter((m) => byCode.get(m.code)?.images.length).map((m) => <option key={m.code} value={m.code}>{m.code} {m.label}</option>)}
              </select>
              en todos
            </label>
            {form.photoMode === 'copiar' && byCode.get(form.photoFrom) && (
              <div className="row" style={{ gap: 6 }}>{byCode.get(form.photoFrom)!.images.map((im) => <img key={im.id} src={thumbUrl(im)} alt="" width={48} height={48} style={{ background: '#fff', borderRadius: 6, objectFit: 'contain' }} />)}</div>
            )}
            <label className="row small">
              <input type="radio" checked={form.photoMode === 'subir'} onChange={() => setForm({ ...form, photoMode: 'subir' })} /> Subir una foto nueva para todos
              {form.photoMode === 'subir' && <input type="file" accept="image/*" onChange={(e) => setForm({ ...form, photoFile: e.target.files?.[0] ?? null })} />}
            </label>
            {form.photoMode !== 'nada' && (
              <label className="row small"><input type="checkbox" checked={form.replacePhotos} onChange={(e) => setForm({ ...form, replacePhotos: e.target.checked })} /> Reemplazar las fotos que ya tienen (si no, {form.photoMode === 'copiar' ? 'solo se ponen en los que no tienen fotos' : 'se agrega detrás de las que tengan'})</label>
            )}
          </fieldset>

          <fieldset className="stack" style={{ border: '1px solid var(--borde)', borderRadius: 10, padding: 12 }}>
            <legend className="small"><b>Descripción</b></legend>
            <label className="row small"><input type="checkbox" checked={form.sameDescription} onChange={(e) => setForm({ ...form, sameDescription: e.target.checked })} /> Usar la misma descripción para todos</label>
            {form.sameDescription && <textarea className="input" rows={5} maxLength={4000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} aria-label="Descripción para todo el grupo" />}
          </fieldset>

          {progress && <p className="small" role="status">{progress}</p>}
          {form.members.length < 2 && <p className="small" style={{ color: 'var(--error)' }}>Un grupo necesita al menos 2 productos. Si guardas así, el grupo se deshace.</p>}
          <div className="row">
            <button type="button" className="btn btn-primario" disabled={busy || !form.name.trim() || form.members.some((m) => !m.label.trim()) || (form.photoMode === 'subir' && !form.photoFile) || (form.photoMode === 'copiar' && !form.photoFrom)} onClick={save}>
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
                    <details>
                      <summary style={{ cursor: 'pointer' }}><b>{l[0].variant_name || l[0].name}</b> <span className="small muted">· {l.length} variantes: {l.map((p) => p.variant_label).join(', ')}</span></summary>
                    {l.map((p) => (
                      <div key={p.code} className="small"><Link to={`/admin/productos/${encodeURIComponent(p.code)}`}>{p.code}</Link> {p.variant_label} <span className="muted">{p.name}</span></div>
                    ))}
                    </details>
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
