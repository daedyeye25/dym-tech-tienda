import { useEffect, useMemo, useState } from 'react';
import { Slide } from '../../components/BannerCarousel';
import { fetchAllProducts } from '../../lib/admin';
import {
  BANNER_FOLDER, deleteBanner, deleteBannerImage, fetchAllBanners, normalizeLink, saveBanner, setBannerOrder, THEMES, validLink,
  type Banner, type BannerTheme,
} from '../../lib/banners';
import { copyImages, thumbUrl, uploadProductImage } from '../../lib/images';
import type { Product, ProductImage } from '../../lib/types';
import { categoriesOf } from '../../lib/useCatalog';

interface Form {
  id: string | null;
  title: string;
  subtitle: string;
  button_text: string;
  link: string;
  theme: BannerTheme;
  active: boolean;
  image: ProductImage | null;
  originalImage: ProductImage | null;
}

const EMPTY: Form = { id: null, title: '', subtitle: '', button_text: 'Ver más', link: '/catalogo', theme: 'marino', active: true, image: null, originalImage: null };

/** Pestaña Banners: el carrusel de publicidad de la portada. */
export default function Banners() {
  const [list, setList] = useState<Banner[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  useEffect(() => {
    fetchAllBanners().then(setList).catch((e: Error) => setMsg({ ok: false, text: e.message }));
    fetchAllProducts().then(setProducts).catch(() => setProducts([]));
  }, []);

  const categories = useMemo(() => categoriesOf(products), [products]);
  const byCode = useMemo(() => new Map(products.map((p) => [p.code, p])), [products]);
  const codeProduct = byCode.get(code.trim());

  function edit(b: Banner | null) {
    setMsg(null);
    setCode('');
    setForm(b ? { id: b.id, title: b.title, subtitle: b.subtitle, button_text: b.button_text, link: b.link, theme: b.theme, active: b.active, image: b.image, originalImage: b.image } : { ...EMPTY });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const patch = (p: Partial<Form>) => setForm((f) => f && { ...f, ...p });

  async function upload(file: File | undefined) {
    if (!file || !form) return;
    setBusy('Subiendo foto…');
    try {
      const img = await uploadProductImage(BANNER_FOLDER, file);
      if (form.image && form.image !== form.originalImage) await deleteBannerImage(form.image);
      patch({ image: img });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  function useProductPhoto() {
    if (!codeProduct?.images[0]) return;
    patch({ image: codeProduct.images[0] });
    setCode('');
  }

  async function save() {
    if (!form) return;
    const link = normalizeLink(form.link);
    if (!form.title.trim()) return setMsg({ ok: false, text: 'Falta el título.' });
    if (!validLink(link)) return setMsg({ ok: false, text: 'El enlace debe empezar con / (una página de la tienda) o con https://' });
    setBusy('Guardando…');
    setMsg(null);
    try {
      let image = form.image;
      // La foto elegida de un producto se copia, así borrar la del producto no deja el banner sin foto.
      if (image && !image.thumb.startsWith(`${BANNER_FOLDER}/`)) [image] = await copyImages(BANNER_FOLDER, [image]);
      const position = form.id ? list!.find((b) => b.id === form.id)!.position : Math.max(0, ...list!.map((b) => b.position)) + 1;
      const saved = await saveBanner(form.id, {
        position, active: form.active, title: form.title.trim(), subtitle: form.subtitle.trim(), button_text: form.button_text.trim(), link, image, theme: form.theme,
      });
      if (form.originalImage && form.originalImage.thumb !== image?.thumb) await deleteBannerImage(form.originalImage);
      setList((l) => (form.id ? l!.map((b) => (b.id === saved.id ? saved : b)) : [...l!, saved]));
      setForm(null);
      setMsg({ ok: true, text: 'Banner guardado. Los clientes lo verán al recargar la tienda.' });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy('');
    }
  }

  async function cancel() {
    if (form?.image && form.image !== form.originalImage) await deleteBannerImage(form.image);
    setForm(null);
  }

  async function move(i: number, d: -1 | 1) {
    if (!list || i + d < 0 || i + d >= list.length) return;
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setList(next.map((b, k) => ({ ...b, position: k + 1 })));
    try {
      await setBannerOrder(next.map((b) => b.id));
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  async function toggle(b: Banner) {
    try {
      const { id, ...rest } = b;
      const saved = await saveBanner(id, { ...rest, active: !b.active });
      setList((l) => l!.map((x) => (x.id === b.id ? saved : x)));
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  async function remove(b: Banner) {
    try {
      await deleteBanner(b);
      setList((l) => l!.filter((x) => x.id !== b.id));
      setConfirmDel(null);
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  }

  return (
    <section className="stack">
      <h1>Banners</h1>
      <p className="small muted">El carrusel de publicidad de la portada. Pasa solo cada 5 segundos; en el celular también se desliza con el dedo. Si no hay banners activos, la portada muestra el logo y el buscador como antes.</p>
      {msg && <p className={`aviso ${msg.ok ? 'aviso-ok' : 'aviso-error'}`} role="status">{msg.text}</p>}

      {form ? (
        <div className="stack caja-precios">
          <b>{form.id ? 'Editar banner' : 'Nuevo banner'}</b>
          <div className="banner-vista"><Slide b={{ ...form, link: '' }} /></div>
          <div className="campo">
            <label htmlFor="b-titulo">Título</label>
            <input id="b-titulo" className="input" maxLength={80} value={form.title} onChange={(e) => patch({ title: e.target.value })} placeholder="Ej.: Estrena teléfono a cuotas" />
          </div>
          <div className="campo">
            <label htmlFor="b-sub">Texto</label>
            <input id="b-sub" className="input" maxLength={160} value={form.subtitle} onChange={(e) => patch({ subtitle: e.target.value })} placeholder="Ej.: Aceptamos Krece y Cashea" />
          </div>
          <div className="grid-2">
            <div className="campo">
              <label htmlFor="b-boton">Texto del botón (vacío = sin botón)</label>
              <input id="b-boton" className="input" maxLength={30} value={form.button_text} onChange={(e) => patch({ button_text: e.target.value })} />
            </div>
            <div className="campo">
              <label htmlFor="b-color">Color</label>
              <select id="b-color" className="input" value={form.theme} onChange={(e) => patch({ theme: e.target.value as BannerTheme })}>
                {THEMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          <div className="campo">
            <label htmlFor="b-enlace">Al tocarlo lleva a</label>
            <select className="input" aria-label="Elegir destino" value="" onChange={(e) => e.target.value && patch({ link: e.target.value })}>
              <option value="">Elegir una categoría…</option>
              <option value="/catalogo">Todo el catálogo</option>
              {categories.map((c) => <option key={c} value={`/catalogo?cat=${c}`}>{c}</option>)}
            </select>
            <input id="b-enlace" className="input" maxLength={300} value={form.link} onChange={(e) => patch({ link: e.target.value })} placeholder="/catalogo?cat=Teléfonos" />
            <span className="small muted">También puedes pegar la dirección de un producto o de una búsqueda de la tienda, o un enlace https:// (por ejemplo Instagram). Vacío = no lleva a ningún lado.</span>
          </div>
          <div className="campo">
            <span className="etiqueta-campo"><b>Foto</b></span>
            <div className="banner-foto-opciones">
              {form.image ? <img src={thumbUrl(form.image)} alt="" /> : <span className="small muted">Sin foto: se muestra el logo de DYM TECH.</span>}
              <label className="btn btn-secundario btn-chico">
                Subir foto
                <input type="file" accept="image/*" hidden disabled={!!busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              {form.image && <button type="button" className="btn btn-secundario btn-chico" onClick={() => patch({ image: null })}>Quitar foto</button>}
            </div>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              <input className="input" style={{ maxWidth: 200 }} aria-label="Código de producto" placeholder="Código de producto" value={code} onChange={(e) => setCode(e.target.value)} />
              <button type="button" className="btn btn-secundario btn-chico" disabled={!codeProduct?.images[0]} onClick={useProductPhoto}>Usar su foto</button>
              {code.trim() && <span className="small muted">{codeProduct ? (codeProduct.images[0] ? codeProduct.name : 'Ese producto no tiene foto') : 'No existe ese código'}</span>}
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={form.active} onChange={(e) => patch({ active: e.target.checked })} />
            Mostrar en la tienda
          </label>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-primario" disabled={!!busy} onClick={save}>{busy || 'Guardar banner'}</button>
            <button type="button" className="btn btn-secundario" disabled={!!busy} onClick={cancel}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-primario" style={{ justifySelf: 'start' }} onClick={() => edit(null)}>+ Nuevo banner</button>
      )}

      {!list && <p className="cargando">Cargando…</p>}
      {list && list.length === 0 && <p className="aviso">Todavía no hay banners.</p>}
      {list && list.map((b, i) => (
        <div className={`banner-fila${b.active ? '' : ' inactivo'}`} key={b.id}>
          <div className="banner-mini"><Slide b={{ ...b, link: '' }} /></div>
          <div className="stack" style={{ gap: 6 }}>
            <b>{i + 1}. {b.title}</b>
            <span className="small muted">{b.active ? 'Visible en la tienda' : 'Oculto'}{b.link && ` · lleva a ${b.link}`}</span>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => edit(b)}>Editar</button>
              <button type="button" className="btn btn-secundario btn-chico" onClick={() => toggle(b)}>{b.active ? 'Ocultar' : 'Mostrar'}</button>
              <button type="button" className="btn btn-secundario btn-chico" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="btn btn-secundario btn-chico" aria-label="Bajar" disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
              {confirmDel === b.id ? (
                <>
                  <button type="button" className="btn btn-chico btn-peligro" onClick={() => remove(b)}>Sí, eliminar</button>
                  <button type="button" className="btn btn-secundario btn-chico" onClick={() => setConfirmDel(null)}>No</button>
                </>
              ) : (
                <button type="button" className="btn btn-secundario btn-chico" onClick={() => setConfirmDel(b.id)}>Eliminar</button>
              )}
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
