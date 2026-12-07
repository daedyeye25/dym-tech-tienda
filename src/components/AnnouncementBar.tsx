import { useEffect, useState } from 'react';
import { useRates } from '../lib/rates';

const DEFAULT = ['🚚 Envíos a toda Venezuela por MRW y ZOOM'];

/** Barra superior: los mensajes que el admin escribe en Ajustes van pasando uno tras otro. */
export default function AnnouncementBar() {
  const rates = useRates();
  const avisos = rates ? rates.avisos : DEFAULT;
  const ms = Math.min(30, Math.max(2, rates?.avisos_segundos ?? 4)) * 1000;
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setI(0);
  }, [avisos.length]);

  useEffect(() => {
    if (avisos.length < 2 || paused) return;
    const t = setInterval(() => setI((n) => (n + 1) % avisos.length), ms);
    return () => clearInterval(t);
  }, [avisos.length, ms, paused]);

  if (!avisos.length) return null;
  return (
    <div className="barra-aviso" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="contenedor barra-aviso-marco" aria-live="polite">
        <p key={i} className={`barra-aviso-texto${avisos.length > 1 ? ' entra' : ''}`}>{avisos[i % avisos.length]}</p>
      </div>
    </div>
  );
}
