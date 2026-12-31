import { useEffect, useMemo, useState } from 'react';
import { fetchAllProducts } from '../../lib/admin';
import { ZINLI } from '../../config';
import { fetchParents, fetchPins, saveGroup, savePins, type Parents } from '../../lib/categories';
import { categoriesOf } from '../../lib/useCatalog';

interface Form {
  previous: string | null; // nombre guardado si se está editando
  name: string;
  subs: string[];
}

const same = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0;

/** Pestaña "Categorías": categorías principales con sus subcategorías para el menú de la tienda. */
export default function Categories() {
  const [all, setAll] = useState<string[] | null>(null);
  const [parents, setParents] = useState<Parents>(new Map());
  const [pins, setPins] = useState<string[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchAllProducts(), fetchParents(), fetchPins()])
      .then(([p, m, f]) => {
        setPins(f);
        setParents(m);
        setAll(categoriesOf(p));
      })
      .catch((e: Error) => setMsg({ ok: false, text: e.message }));
  }, []);

  const groups = useMemo(() => {
    const g = new Map<string, string[]>();
    for (const [c, p] of parents) g.set(p, [...(g.get(p) ?? []), c].sort((a, b) => a.localeCompare(b, 'es')));
    return [...g].sort((a, b) => a[0].localeCompare(b[0], 'es'));
  }, [parents]);
  const loose = (all ?? []).filter((c) => !parents.has(c) && !groups.some(([g]) => g === c));

  // Lo que sale en el menú: principales, sueltas y Zinli. Una fija que ya no exista se ignora.
  const mains = [...groups.map(([g]) => g), ...loose, ZINLI.name].sort((a, b) => a.localeCompare(b, 'es'));
  const fixed = pins.filter((c) => mains.includes(c));

  async function changePins(next: string[]) {
    setBusy(true);
    setMsg(null);
    try {
      await savePins(next);
      setPins(next);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    setBusy(false);
  }

  function movePin(i: number, d: -1 | 1) {
    const next = [...fixed];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    void changePins(next);
  }

  async function save(f: Form) {
    // Si el nombre ya existe en el Excel o como principal, se usa escrito igual.
    const typed = f.name.trim().replace(/\s+/g, ' ');
    const name = groups.map(([g]) => g).find((g) => same(g, typed)) ?? all!.find((c) => same(c, typed)) ?? typed;
    const subs = f.subs.filter((c) => c !== name);
    if (parents.has(name) && parents.get(name) !== f.previous) return setMsg({ ok: false, text: `"${name}" ya es subcategoría de "${parents.get(name)}". Quítala de ahí primero.` });
    if (name !== f.previous && groups.some(([g]) => g === name)) return setMsg({ ok: false, text: `Ya existe la principal "${name}". Edítala en la lista de abajo.` });
    if (f.subs.length && !subs.length) return setMsg({ ok: false, text: 'Elige al menos una subcategoría distinta de la principal.' });
    setBusy(true);
    setMsg(null);
    try {
      await saveGroup(name, subs, f.previous, parents);
      // Si se cambia el nombre de una principal fija, sigue fija en el mismo lugar.
      if (f.previous && f.previous !== name && pins.includes(f.previous)) {
        const next = [...new Set(pins.map((c) => (c === f.previous ? name : c)))];
        await savePins(next);
        setPins(next);
      }
      setForm(null);
      setConfirmDel(null);
      setMsg({ ok: true, text: subs.length ? `"${name}" guardada con ${subs.length} ${subs.length === 1 ? 'subcategoría' : 'subcategorías'}.` : `"${name}" se deshizo: sus categorías vuelven a salir sueltas en el menú.` });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
    // También tras un error: puede haberse guardado una parte.
    await fetchParents().then(setParents).catch(() => undefined);
    setBusy(false);
  }

  function edit(f: Form) {
    setMsg(null);
    setForm(f);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Se pueden elegir las sueltas y las que ya son de esta principal.
  const options = form ? (all ?? []).filter((c) => loose.includes(c) || (form.previous !== null && (parents.get(c) === form.previous || c === form.previous))) : [];

  return (
    <section className="stack">
      <h1>Categorías</h1>
      <p className="small muted">Junta varias categorías del Excel dentro de una principal. En el menú de la tienda sale solo la principal y, al tocarla, se abre la lista con sus subcategorías. El Excel no cambia y las categorías nuevas salen sueltas hasta que las pongas en una principal.</p>
      {msg && <p className={`aviso ${msg.ok ? 'aviso-ok' : 'aviso-error'}`} role="status">{msg.text}</p>}
      {all === null ? !msg && <p>Cargando…</p> : (
        <>
          {form ? (
            <form className="caja-precios stack" onSubmit={(e) => { e.preventDefault(); void save(form); }}>
              <div className="campo">
                <label htmlFor="cat-principal">Categoría principal</label>
                <input id="cat-principal" className="input" list="cat-existentes" maxLength={60} required autoFocus placeholder="Ej.: Accesorios" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <datalist id="cat-existentes">{loose.map((c) => <option key={c} value={c} />)}</datalist>
                <span className="small muted">Escribe un nombre nuevo o elige una categoría que ya tengas.</span>
              </div>
              <div className="stack" role="group" aria-label="Subcategorías">
                <span className="label">Subcategorías</span>
                <div className="cat-opciones">
                  {options.filter((c) => !same(c, form.name.trim())).map((c) => (
                    <label key={c} className="row small">
                      <input type="checkbox" checked={form.subs.includes(c)} onChange={(e) => setForm({ ...form, subs: e.target.checked ? [...form.subs, c] : form.subs.filter((x) => x !== c) })} /> {c}
                    </label>
                  ))}
                </div>
              </div>
              <div className="row">
                <button className="btn btn-primario" disabled={busy || !form.name.trim() || form.subs.length === 0}>{busy ? 'Guardando…' : 'Guardar'}</button>
                <button type="button" className="btn btn-secundario" disabled={busy} onClick={() => setForm(null)}>Cancelar</button>
              </div>
            </form>
          ) : (
            <div><button type="button" className="btn btn-primario" onClick={() => edit({ previous: null, name: '', subs: [] })}>+ Nueva categoría principal</button></div>
          )}

          {groups.map(([name, subs]) => (
            <div key={name} className="caja-precios cat-grupo">
              <div><b>{name}</b><br /><span className="small muted">{subs.join(' · ')}</span></div>
              <button type="button" className="btn btn-secundario btn-chico" disabled={busy} onClick={() => edit({ previous: name, name, subs })}>Editar</button>
              {confirmDel === name
                ? <button type="button" className="btn btn-peligro btn-chico" disabled={busy} onClick={() => void save({ previous: name, name, subs: [] })}>Confirmar deshacer</button>
                : <button type="button" className="btn btn-secundario btn-chico" disabled={busy} onClick={() => setConfirmDel(name)}>Deshacer</button>}
            </div>
          ))}

          <div className="caja-precios stack">
            <div><b>Fijas al principio del menú</b><br /><span className="small muted">Salen primero, en este orden. Las demás se ordenan solas, de la más a la menos visitada. Los cambios se guardan al momento.</span></div>
            {fixed.length > 0 && (
              <ol className="cat-fijas">
                {fixed.map((c, i) => (
                  <li key={c}>
                    <span>{i + 1}. {c}</span>
                    <button type="button" className="btn btn-secundario btn-chico" disabled={busy || i === 0} aria-label={`Subir ${c}`} onClick={() => movePin(i, -1)}>↑</button>
                    <button type="button" className="btn btn-secundario btn-chico" disabled={busy || i === fixed.length - 1} aria-label={`Bajar ${c}`} onClick={() => movePin(i, 1)}>↓</button>
                    <button type="button" className="btn btn-secundario btn-chico" disabled={busy} aria-label={`Quitar ${c} de las fijas`} onClick={() => void changePins(fixed.filter((x) => x !== c))}>Quitar</button>
                  </li>
                ))}
              </ol>
            )}
            <select className="input" style={{ maxWidth: 320 }} aria-label="Agregar una categoría fija" value="" disabled={busy} onChange={(e) => e.target.value && void changePins([...fixed, e.target.value])}>
              <option value="">+ Agregar una fija…</option>
              {mains.filter((c) => !fixed.includes(c)).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <p className="small"><b>Sueltas en el menú ({loose.length}):</b> <span className="muted">{loose.join(' · ') || 'ninguna'}</span></p>
        </>
      )}
    </section>
  );
}
