import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Prices from '../../components/Prices';
import Stock from '../../components/Stock';
import { fetchAllProducts, fetchProductAdmin, updateProduct } from '../../lib/admin';
import { normBrand } from '../../lib/filters';
import { deleteProductImage, MAX_IMAGES, thumbUrl, uploadProductImage } from '../../lib/images';
import type { Product, ProductImage, Spec } from '../../lib/types';
import { productsPath } from '../../lib/adminFilters';

export default function ProductEdit() {
  const { code = '' } = useParams();
  const [p, setP] = useState<Product | null | undefined>(undefined);
  const [description, setDescription] = useState('');
  const [brand, setBrand] = useState('');
  const [brands, setBrands] = useState<string[]>([]);
  useEffect(() => {
    fetchAllProducts()
      .then((all) => setBrands([...new Set(all.map((x) => normBrand(x.brand)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))))
      .catch(() => setBrands([]));
  }, []);
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [featured, setFeatured] = useState(false);
  const [visible, setVisible] = useState(true);
  const [krece, setKrece] = useState(false);
  const [cashea, setCashea] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState('');

  useEffect(() => {
    fetchProductAdmin(code)
      .then((d) => {
        setP(d);
        if (d) {
          setDescription(d.description);
          setBrand(d.brand);
          setSpecs(d.specs);
          setFeatured(d.featured);
          setVisible(d.visible);
          setKrece(d.krece);
          setCashea(d.cashea);
        }
      })
      .catch((e: Error) => setMsg({ ok: false, text: e.message }));
  }, [code]);

  if (p === undefined) return <p className="cargando">Cargando…</p>;
  if (p === null) return <p className="aviso">No existe el producto {code}. <Link to={productsPath()}>Volver</Link></p>;

  async function saveImages(images: ProductImage[]) {
    const updated = await updateProduct(p!.code, { images });
    setP(updated);
  }

  async function addImages(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_IMAGES - p!.images.length;
    const list = [...files].slice(0, room);
    if (files.length > room) setMsg({ ok: false, text: `Máximo ${MAX_IMAGES} imágenes por producto; se subirán ${room}.` });
    let images = [...p!.images];
    try {
      for (const [i, f] of list.entries()) {
        setBusy(`Comprimiendo y subiendo ${i + 1} de ${list.length}…`);
        images = [...images, await uploadProductImage(p!.code, f)];
        await saveImages(images);
      }
      setMsg({ ok: true, text: 'Imágenes subidas.' });
    } catch (e) {
      setMsg({ ok: false, text: `Error al subir: ${(e as Error).message}` });
    } finally {
      setBusy('');
    }
  }

  async function removeImage(img: ProductImage) {
    setBusy('Borrando imagen…');
    try {
      await saveImages(p!.images.filter((i) => i.id !== img.id));
      await deleteProductImage(img);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  async function move(index: number, dir: -1 | 1) {
    const imgs = [...p!.images];
    const j = index + dir;
    if (j < 0 || j >= imgs.length) return;
    [imgs[index], imgs[j]] = [imgs[j], imgs[index]];
    setBusy('Guardando orden…');
    try {
      await saveImages(imgs);
    } finally {
      setBusy('');
    }
  }

  async function save() {
    setBusy('Guardando…');
    try {
      const cleanSpecs = specs.map((s) => ({ k: s.k.trim(), v: s.v.trim() })).filter((s) => s.k && s.v);
      const updated = await updateProduct(p!.code, { description: description.trim(), brand: normBrand(brand), specs: cleanSpecs, featured, visible, krece, cashea });
      setP(updated);
      setSpecs(updated.specs);
      setMsg({ ok: true, text: 'Cambios guardados.' });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  async function confirmPhotos() {
    setBusy('Publicando…');
    try {
      const updated = await updateProduct(p!.code, { name_review: false, previous_name: null });
      setP(updated);
      setMsg({ ok: true, text: p!.images.length ? 'Listo: el producto vuelve a la tienda con estas fotos.' : 'Listo.' });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  const published = visible && p.images.length > 0 && !p.name_review;

  return (
    <section className="stack" style={{ maxWidth: 820 }}>
      <p className="small"><Link to={productsPath()}>← Productos</Link></p>
      <h1>{p.name}</h1>
      <p className="muted small">Cód. {p.code} · {p.category}{!p.in_last_upload && ' · no presente en la última carga'}</p>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div style={{ minWidth: 220, flex: 1 }}><Prices max={p.price_max} offer={p.price_offer} /></div>
        <Stock stock={p.stock} />
      </div>
      {p.name_review && (
        <div className="aviso aviso-error" role="status">
          <div>
            <b>Pausado en la tienda: cambió el nombre en el Excel.</b><br />
            Antes: <i>{p.previous_name || '—'}</i><br />
            Ahora: <i>{p.name}</i>
          </div>
          <p className="small" style={{ margin: '8px 0 12px' }}>Si las fotos de abajo siguen siendo del producto, confírmalo. Si no, bórralas, sube las nuevas y luego confirma.</p>
          <div className="row">
            <button className="btn btn-primario" onClick={confirmPhotos} disabled={!!busy || p.images.length === 0}>
              {p.images.length ? 'Las fotos están bien: volver a publicar' : 'Sube al menos una foto para publicar'}
            </button>
          </div>
        </div>
      )}
      {!p.name_review && <p className={`aviso ${published ? 'aviso-ok' : ''}`}>
        {published ? <>Publicado en la tienda. <Link to={`/producto/${encodeURIComponent(p.code)}`}>Ver</Link></> : !visible ? 'Oculto a mano: no aparece en la tienda.' : 'No aparece en la tienda hasta que tenga al menos una imagen.'}
      </p>}
      <p className="small muted">Nombre, categoría, stock y precios vienen del Excel diario; edítalos en el sistema de inventario.</p>

      <h2>Imágenes ({p.images.length}/{MAX_IMAGES})</h2>
      <p className="small muted">La primera es la principal. Se comprimen en tu navegador a WebP (miniatura ~400 px y grande ~1000 px).</p>
      <div className="editor-imgs">
        {p.images.map((img, i) => (
          <div className="editor-img" key={img.id}>
            <img src={thumbUrl(img)} alt={`Imagen ${i + 1}`} />
            {i === 0 && <span className="etiqueta etiqueta-oferta">Principal</span>}
            <div className="acciones">
              <button onClick={() => move(i, -1)} disabled={!!busy || i === 0} aria-label="Mover a la izquierda">◀</button>
              <button onClick={() => removeImage(img)} disabled={!!busy} aria-label="Borrar imagen">🗑</button>
              <button onClick={() => move(i, 1)} disabled={!!busy || i === p.images.length - 1} aria-label="Mover a la derecha">▶</button>
            </div>
          </div>
        ))}
        {p.images.length < MAX_IMAGES && (
          <label className="editor-img zona-carga" style={{ background: 'transparent', display: 'grid', placeItems: 'center' }}>
            <span className="small">+ Agregar</span>
            <input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={(e) => { addImages(e.target.files); e.target.value = ''; }} />
          </label>
        )}
      </div>

      <h2>Detalles</h2>
      <div className="campo">
        <label htmlFor="brand">Marca</label>
        <input id="brand" className="input" maxLength={60} list="marcas-conocidas" placeholder="Ej.: SAMSUNG (vacío = Otras marcas)" value={brand} onChange={(e) => setBrand(e.target.value)} />
        <datalist id="marcas-conocidas">{brands.map((b) => <option key={b} value={b} />)}</datalist>
        <p className="small muted">Sale como filtro de marca en la tienda. Sin marca, el producto aparece en "Otras marcas".</p>
      </div>
      <div className="campo">
        <label htmlFor="desc">Descripción</label>
        <textarea id="desc" className="input" rows={5} maxLength={3000} value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <div className="stack">
        <span className="label">Especificaciones</span>
        {specs.map((s, i) => (
          <div className="row" key={i}>
            <input className="input" style={{ flex: 1 }} placeholder="Ej. Capacidad" aria-label="Nombre" value={s.k} onChange={(e) => setSpecs(specs.map((x, j) => (j === i ? { ...x, k: e.target.value } : x)))} />
            <input className="input" style={{ flex: 1 }} placeholder="Ej. 16 GB" aria-label="Valor" value={s.v} onChange={(e) => setSpecs(specs.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)))} />
            <button className="btn btn-secundario btn-chico" onClick={() => setSpecs(specs.filter((_, j) => j !== i))} aria-label="Quitar">✕</button>
          </div>
        ))}
        <button className="btn btn-secundario btn-chico" onClick={() => setSpecs([...specs, { k: '', v: '' }])}>+ Agregar especificación</button>
      </div>
      <label className="toggle"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> Visible en la tienda (si tiene imagen)</label>
      <label className="toggle"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} /> Destacado en el inicio (lleva la etiqueta Oferta)</label>
      <label className="toggle"><input type="checkbox" checked={krece} onChange={(e) => setKrece(e.target.checked)} /> Acepta Krece (muestra la etiqueta en la tienda)</label>
      <label className="toggle"><input type="checkbox" checked={cashea} onChange={(e) => setCashea(e.target.checked)} /> Acepta Cashea (muestra la etiqueta en la tienda)</label>

      {msg && <p className={`aviso ${msg.ok ? 'aviso-ok' : 'aviso-error'}`} role="status">{msg.text}</p>}
      {busy && <p className="muted" role="status">{busy}</p>}
      <div className="row">
        <button className="btn btn-primario" onClick={save} disabled={!!busy}>Guardar cambios</button>
      </div>
    </section>
  );
}
