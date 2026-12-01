import { useEffect, useState } from 'react';
import { getSettings, setNewProductsVisible } from '../../lib/admin';

export default function Settings() {
  const [value, setValue] = useState<boolean | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    getSettings().then((s) => setValue(s.new_products_visible)).catch((e: Error) => setMsg(e.message));
  }, []);

  async function change(v: boolean) {
    setValue(v);
    try {
      await setNewProductsVisible(v);
      setMsg('Guardado.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <section className="stack" style={{ maxWidth: 640 }}>
      <h1>Ajustes</h1>
      {value !== null && (
        <div className="opciones">
          <label className="opcion">
            <input type="radio" name="nuevos" checked={value} onChange={() => change(true)} />
            <span><b>Publicar productos nuevos apenas tengan imagen</b><br /><span className="small muted">Recomendado. Un producto sin fotos nunca aparece en la tienda.</span></span>
          </label>
          <label className="opcion">
            <input type="radio" name="nuevos" checked={!value} onChange={() => change(false)} />
            <span><b>Dejar los productos nuevos ocultos</b><br /><span className="small muted">Tendrás que marcarlos como visibles a mano, uno por uno.</span></span>
          </label>
        </div>
      )}
      {msg && <p className="aviso" role="status">{msg}</p>}
      <p className="small muted">WhatsApp, dirección, redes sociales y garantía se editan en <code>src/config.ts</code> del repositorio.</p>
    </section>
  );
}
