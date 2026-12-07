import { useLayoutEffect, useRef, useState } from 'react';
import { fillAvisos } from '../lib/format';
import { useRates } from '../lib/rates';

const DEFAULT = ['🚚 Envíos a toda Venezuela por MRW y ZOOM'];

/** Píxeles por segundo según el ajuste de velocidad (menos segundos = más rápido). */
export const pxPerSecond = (segundos: number) => 300 / Math.min(30, Math.max(2, segundos));

/** Texto que corre hacia la izquierda, con un buen espacio entre un mensaje y el siguiente. */
export function Marquee({ items, segundos }: { items: string[]; segundos: number }) {
  const marco = useRef<HTMLDivElement>(null);
  const grupo = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ width: 0, reps: 2 });

  useLayoutEffect(() => {
    const measure = () => {
      const w = grupo.current?.offsetWidth ?? 0;
      const view = marco.current?.offsetWidth ?? 0;
      // Copias suficientes para que nunca quede un hueco vacío en pantallas anchas.
      if (w) setM({ width: w, reps: Math.max(2, Math.ceil((view * 2) / w)) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (marco.current) ro.observe(marco.current);
    return () => ro.disconnect();
  }, [items.join('\n')]);

  const style = {
    '--marquesina-ancho': `${m.width}px`,
    '--marquesina-duracion': `${m.width ? m.width / pxPerSecond(segundos) : 30}s`,
  } as React.CSSProperties;

  return (
    <div className="marquesina" ref={marco}>
      <p className="visually-hidden">{items.join(' · ')}</p>
      <div className={`marquesina-pista${m.width ? ' corre' : ''}`} style={style} aria-hidden="true">
        {Array.from({ length: m.reps }, (_, r) => (
          <div className="marquesina-grupo" key={r} ref={r === 0 ? grupo : undefined}>
            {items.map((t, i) => <span className="marquesina-item" key={i}>{t}</span>)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Barra superior fija: los mensajes que el admin escribe en Ajustes corren de derecha a izquierda. */
export default function AnnouncementBar() {
  const rates = useRates();
  const avisos = rates ? fillAvisos(rates.avisos, rates.tasa_bcv) : DEFAULT;
  if (!avisos.length) return null;
  return (
    <div className="barra-aviso">
      <Marquee items={avisos} segundos={rates?.avisos_segundos ?? 4} />
    </div>
  );
}
