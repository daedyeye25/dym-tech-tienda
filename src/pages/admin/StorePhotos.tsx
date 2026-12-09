import { useEffect, useState } from 'react';
import { compressImage, siteOrStorageUrl, uploadCompressed } from '../../lib/images';
import {
  addStorePhoto, deleteStorePhoto, fetchAllStorePhotos, setStorePhotoOrder, STORE_PHOTO_FOLDER, updateStorePhoto, type StorePhoto,
} from '../../lib/storePhotos';

/** Pestaña "Fotos de la tienda": la galería real que se ve en "Visítanos en Yaritagua". */
export default function StorePhotos() {
  const [list, setList] = useState<StorePhoto[] | null>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  useEffect(() => {
    fetchAllStorePhotos().then(setList).catch((e: Error) => setMsg({ ok: false, text: e.message }));
  }, []);

  const fail = (e: unknown) => setMsg({ ok: false, text: (e as Error).message });

  async function upload(files: FileList | null) {
    if (!files?.length || !list) return;
    setMsg(null);
    let next = list;
    try {
      for (const f of Array.from(files)) {
        setBusy(`Subiendo ${f.name}…`);
        const img = await uploadCompressed(STORE_PHOTO_FOLDER, await compressImage(f));
        const row = await addStorePhoto(img, next.length + 1);
        next = [...next, row];
        setList(next);
      }
      setMsg({ ok: true, text: 'Foto subida. Ya se ve en la tienda.' });
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  }

  async function move(i: number, d: -1 | 1) {
    if (!list || i + d < 0 || i + d >= list.length) return;
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setList(next);
    try {
      await setStorePhotoOrder(next.map((p) => p.id));
    } catch (e) {
      fail(e);
    }
  }

  async function toggle(p: StorePhoto) {
    try {
      await updateStorePhoto(p.id, { active: !p.active });
      setList((l) => l!.map((x) => (x.id === p.id ? { ...x, active: !p.active } : x)));
    } catch (e) {
      fail(e);
    }
  }

  async function saveCaption(p: StorePhoto, caption: string) {
    if (caption === p.caption) return;
    try {
      await updateStorePhoto(p.id, { caption });
      setList((l) => l!.map((x) => (x.id === p.id ? { ...x, caption } : x)));
    } catch (e) {
      fail(e);
    }
  }

  async function remove(p: StorePhoto) {
    try {
      await deleteStorePhoto(p);
      setList((l) => l!.filter((x) => x.id !== p.id));
      setConfirmDel(null);
    } catch (e) {
      fail(e);
    }
  }

  return (
    <section className="stack">
      <h1>Fotos de la tienda</h1>
      <p className="small muted">Las fotos reales que se ven en la sección "Visítanos en Yaritagua" de la portada. Sube las que quieras, cámbiales el orden, ocúltalas o bórralas. Se comprimen solas.</p>
      {msg && <p className={`aviso ${msg.ok ? 'aviso-ok' : 'aviso-error'}`} role="status">{msg.text}</p>}
      <div>
        <label className="btn btn-primario">
          {busy || '+ Subir fotos'}
          <input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={(e) => { void upload(e.target.files); e.target.value = ''; }} />
        </label>
      </div>
      {list === null ? <p>Cargando…</p> : list.length === 0 ? <p className="muted">Aún no hay fotos: la sección se muestra sin galería.</p> : (
        <ul className="fotos-admin">
          {list.map((p, i) => (
            <li key={p.id} className={`caja-precios${p.active ? '' : ' foto-oculta'}`}>
              <img src={siteOrStorageUrl(p.image.thumb)} alt={p.caption || 'Foto de la tienda'} />
              <input className="input" maxLength={80} defaultValue={p.caption} placeholder="Texto bajo la foto (opcional)" aria-label="Texto de la foto" onBlur={(e) => void saveCaption(p, e.target.value.trim())} />
              <div className="fotos-acciones">
                <button type="button" className="btn btn-secundario btn-chico" onClick={() => void move(i, -1)} disabled={i === 0} aria-label="Mover antes">←</button>
                <button type="button" className="btn btn-secundario btn-chico" onClick={() => void move(i, 1)} disabled={i === list.length - 1} aria-label="Mover después">→</button>
                <button type="button" className="btn btn-secundario btn-chico" onClick={() => void toggle(p)}>{p.active ? 'Ocultar' : 'Mostrar'}</button>
                {confirmDel === p.id
                  ? <button type="button" className="btn btn-peligro btn-chico" onClick={() => void remove(p)}>Confirmar borrar</button>
                  : <button type="button" className="btn btn-secundario btn-chico" onClick={() => setConfirmDel(p.id)}>Borrar</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
