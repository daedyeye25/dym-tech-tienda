import { useEffect, useState } from 'react';
import { Marquee } from '../../components/AnnouncementBar';
import { bs, fillAvisos, TASA_TAG } from '../../lib/format';
import { clearRatesCache, fetchRates, saveAvisos } from '../../lib/rates';

const MAX = 12;
const LARGO = 120;
const VELOCIDADES: [number, string][] = [[2, 'Muy rápida'], [3, 'Rápida'], [4, 'Normal'], [6, 'Lenta'], [10, 'Muy lenta']];

/** Mensajes de la barra superior de la tienda: agregar, editar, ordenar, borrar y velocidad. */
export default function Announcements() {
  const [items, setItems] = useState<string[] | null>(null);
  const [segundos, setSegundos] = useState(4);
  const [tasa, setTasa] = useState<number | null>(null);
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    clearRatesCache();
    fetchRates()
      .then((r) => {
        setItems(r.avisos.length ? r.avisos : ['']);
        setSegundos(r.avisos_segundos);
        setTasa(r.tasa_bcv);
        setSaved(JSON.stringify([r.avisos, r.avisos_segundos]));
      })
      .catch((e: Error) => setMsg({ ok: false, text: e.message }));
  }, []);

  const clean = (items ?? []).map((a) => a.trim()).filter(Boolean);
  const changed = items !== null && JSON.stringify([clean, segundos]) !== saved;


  function set(i: number, v: string) {
    setItems((l) => l && l.map((x, j) => (j === i ? v : x)));
    setMsg(null);
  }
  function move(i: number, d: -1 | 1) {
    setItems((l) => {
      if (!l || i + d < 0 || i + d >= l.length) return l;
      const n = [...l];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  }
  function remove(i: number) {
    setItems((l) => l && l.filter((_, j) => j !== i));
    setMsg(null);
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await saveAvisos(clean, segundos);
      setItems(clean.length ? clean : ['']);
      setSaved(JSON.stringify([clean, segundos]));
      setMsg({ ok: true, text: clean.length ? 'Guardado. Los clientes lo verán al recargar la tienda.' : 'Guardado. La barra superior queda oculta porque no hay mensajes.' });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2>Mensajes de la barra superior</h2>
      <p className="small muted">Corren de derecha a izquierda, uno detrás de otro, en la franja fija de arriba de la tienda. Puedes usar emojis.</p>
      {items && (
        <div className="stack caja-precios">
          <div className="barra-aviso vista-previa">
            {clean.length ? <Marquee items={(fillAvisos(clean, tasa).length ? fillAvisos(clean, tasa) : clean)} segundos={segundos} /> : <p className="barra-aviso-vacia">Sin mensajes: la barra no se muestra</p>}
          </div>
          {items.map((a, i) => (
            <div className="aviso-fila" key={i}>
              <span className="aviso-num">{i + 1}</span>
              <input className="input" aria-label={`Mensaje ${i + 1}`} maxLength={LARGO} placeholder="Ej.: 💳 Paga con Krece o Cashea" value={a} onChange={(e) => set(i, e.target.value)} />
              <button type="button" className="btn btn-secundario btn-chico" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="btn btn-secundario btn-chico" aria-label="Bajar" disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="btn btn-secundario btn-chico" aria-label={`Eliminar mensaje ${i + 1}`} onClick={() => remove(i)}>✕</button>
            </div>
          ))}
          <div className="row">
            <button type="button" className="btn btn-secundario" disabled={items.length >= MAX} onClick={() => setItems((l) => l && [...l.filter((x, i, a) => x.trim() || i < a.length - 1), ''])}>
              + Agregar mensaje
            </button>
            <button type="button" className="btn btn-secundario" disabled={items.length >= MAX || items.some((a) => a.includes(TASA_TAG))} onClick={() => setItems((l) => l && [...l.filter((x) => x.trim()), `💱 Tasa BCV del día: ${TASA_TAG}`])}>
              + Agregar tasa BCV del día
            </button>
          </div>
          <p className="small muted">El texto <b>{TASA_TAG}</b> se cambia solo por la tasa BCV de hoy{tasa ? ` (ahora: ${bs(tasa)})` : ''}. La tasa se actualiza sola cada 30 minutos. Puedes ponerlo dentro de cualquier frase, por ejemplo: "Dólar BCV hoy: {TASA_TAG}".</p>
          <div className="campo">
            <label htmlFor="velocidad">Velocidad del texto</label>
            <select id="velocidad" className="input" style={{ maxWidth: 240 }} value={segundos} onChange={(e) => setSegundos(Number(e.target.value))}>
              {!VELOCIDADES.some(([v]) => v === segundos) && <option value={segundos}>Personalizada</option>}
              {VELOCIDADES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-primario" style={{ justifySelf: 'start' }} disabled={busy || !changed} onClick={save}>
            {busy ? 'Guardando…' : 'Guardar mensajes'}
          </button>
          {msg && <p className={`aviso ${msg.ok ? 'aviso-ok' : 'aviso-error'}`} role="status">{msg.text}</p>}
        </div>
      )}
      {!items && msg && <p className="aviso aviso-error">{msg.text}</p>}
    </>
  );
}
