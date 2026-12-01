import { useState } from 'react';
import { fetchAllProducts, updateProduct } from '../../lib/admin';
import { MAX_IMAGES, uploadProductImage } from '../../lib/images';
import SameImage from './SameImage';

interface Row {
  file: string;
  code: string;
  status: string;
  ok: boolean;
}

/** "01001.jpg" -> "01001"; "01001-2.jpg" o "01001_2.jpg" -> "01001" (2ª imagen). */
export function codeFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[-_ ]\d{1,2}$/, '').trim();
}

export default function BulkImages() {
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  async function run(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    const list = [...files].filter((f) => f.type.startsWith('image/')).sort((a, b) => a.name.localeCompare(b.name));
    const products = new Map((await fetchAllProducts()).map((p) => [p.code, p]));
    const out: Row[] = list.map((f) => ({ file: f.name, code: codeFromFileName(f.name), status: 'En cola', ok: true }));
    setRows([...out]);
    for (const [i, f] of list.entries()) {
      const r = out[i];
      const p = products.get(r.code);
      if (!p) {
        Object.assign(r, { status: 'No existe un producto con ese código', ok: false });
      } else if (p.images.length >= MAX_IMAGES) {
        Object.assign(r, { status: `Ya tiene ${MAX_IMAGES} imágenes`, ok: false });
      } else {
        try {
          r.status = 'Subiendo…';
          setRows([...out]);
          const img = await uploadProductImage(p.code, f);
          const updated = await updateProduct(p.code, { images: [...p.images, img] });
          products.set(p.code, updated);
          Object.assign(r, { status: `Lista (${updated.images.length}/${MAX_IMAGES})`, ok: true });
        } catch (e) {
          Object.assign(r, { status: `Error: ${(e as Error).message}`, ok: false });
        }
      }
      setRows([...out]);
    }
    setBusy(false);
  }

  const done = rows.filter((r) => r.ok && r.status.startsWith('Lista')).length;

  return (
    <div>
    <section className="stack">
      <h1>Subida masiva de imágenes</h1>
      <p className="muted">
        Nombra cada foto con el código del producto: <b>01001.jpg</b>. Para varias fotos del mismo producto: <b>01001-1.jpg</b>, <b>01001-2.jpg</b>.
        Se agregan detrás de las que ya tenga (máximo {MAX_IMAGES}).
      </p>
      <label className="zona-carga" style={{ display: 'block' }}>
        <b>{busy ? 'Subiendo…' : 'Elegir fotos'}</b>
        <input type="file" accept="image/*" multiple hidden disabled={busy} onChange={(e) => { run(e.target.files); e.target.value = ''; }} />
      </label>
      {rows.length > 0 && (
        <>
          <p className="small">{done} de {rows.length} listas.</p>
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Archivo</th><th>Código</th><th>Estado</th></tr></thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}><td>{r.file}</td><td>{r.code}</td><td style={{ color: r.ok ? undefined : 'var(--error)' }}>{r.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
    <SameImage />
    </div>
  );
}
