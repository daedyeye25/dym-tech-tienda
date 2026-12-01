import { useState } from 'react';
import { fetchAllProducts, updateProduct } from '../../lib/admin';
import { MAX_IMAGES, compressImage, uploadCompressed } from '../../lib/images';

interface Row {
  code: string;
  status: string;
  ok: boolean;
}

/** "01001, 01002\n01003" -> ["01001", "01002", "01003"] (sin repetidos). */
export function parseCodes(text: string): string[] {
  return [...new Set(text.split(/[\s,;]+/).map((c) => c.trim()).filter(Boolean))];
}

/** Una misma foto para varios productos: se comprime una sola vez y se sube a cada código. */
export default function SameImage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [codesText, setCodesText] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const codes = parseCodes(codesText);

  function pick(f: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : '');
    setRows([]);
  }

  async function run() {
    if (!file || !codes.length) return;
    setBusy(true);
    const out: Row[] = codes.map((code) => ({ code, status: 'En cola', ok: true }));
    setRows([...out]);
    try {
      const [products, compressed] = await Promise.all([
        fetchAllProducts().then((l) => new Map(l.map((p) => [p.code, p]))),
        compressImage(file),
      ]);
      for (const r of out) {
        const p = products.get(r.code);
        if (!p) Object.assign(r, { status: 'No existe un producto con ese código', ok: false });
        else if (p.images.length >= MAX_IMAGES) Object.assign(r, { status: `Ya tiene ${MAX_IMAGES} imágenes`, ok: false });
        else {
          try {
            r.status = 'Subiendo…';
            setRows([...out]);
            const img = await uploadCompressed(p.code, compressed);
            const updated = await updateProduct(p.code, { images: [...p.images, img] });
            Object.assign(r, { status: `Lista (${updated.images.length}/${MAX_IMAGES})`, ok: true });
          } catch (e) {
            Object.assign(r, { status: `Error: ${(e as Error).message}`, ok: false });
          }
        }
        setRows([...out]);
      }
    } catch (e) {
      out.forEach((r) => Object.assign(r, { status: `Error: ${(e as Error).message}`, ok: false }));
      setRows([...out]);
    }
    setBusy(false);
  }

  const done = rows.filter((r) => r.ok && r.status.startsWith('Lista')).length;

  return (
    <section className="stack" style={{ marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--azul-3)' }}>
      <h2>Una foto para varios productos</h2>
      <p className="muted">
        Elige una foto y escribe los códigos que la van a usar, separados por coma, espacio o uno por línea. Se agrega detrás de las fotos que ya tenga cada producto.
      </p>
      <label className="zona-carga" style={{ display: 'block' }}>
        {preview ? <img src={preview} alt="Foto elegida" style={{ maxHeight: 140, margin: '0 auto 8px', display: 'block' }} /> : null}
        <b>{file ? `Cambiar foto (${file.name})` : 'Elegir foto'}</b>
        <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { pick(e.target.files?.[0] ?? null); e.target.value = ''; }} />
      </label>
      <label style={{ display: 'grid', gap: 6 }}>
        <span>Códigos</span>
        <textarea className="input" rows={4} placeholder="01001, 01002, 01003" value={codesText} disabled={busy} onChange={(e) => setCodesText(e.target.value)} />
      </label>
      <div><button type="button" className="btn btn-primario" disabled={busy || !file || !codes.length} onClick={run}>
        {busy ? 'Subiendo…' : `Subir a ${codes.length} producto${codes.length === 1 ? '' : 's'}`}
      </button></div>
      {rows.length > 0 && (
        <>
          <p className="small">{done} de {rows.length} listas.</p>
          <div className="tabla-wrap">
            <table className="tabla">
              <thead><tr><th>Código</th><th>Estado</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.code}><td>{r.code}</td><td style={{ color: r.ok ? undefined : 'var(--error)' }}>{r.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
