import { useEffect, useRef, useState, type ReactNode } from 'react';

/** Fila de productos que se desliza en el celular; muestra una flecha discreta mientras haya más a la derecha. */
export default function SwipeRow({ children }: { children: ReactNode }) {
  const pista = useRef<HTMLDivElement>(null);
  const [mas, setMas] = useState(false);

  const medir = () => {
    const el = pista.current;
    if (el) setMas(el.scrollWidth - el.clientWidth - el.scrollLeft > 12 && getComputedStyle(el).display === 'flex');
  };
  useEffect(() => {
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  });

  return (
    <div className="fila-desliz">
      <div className="grilla carrusel" ref={pista} onScroll={medir}>{children}</div>
      {mas && (
        <button type="button" className="fila-flecha" aria-label="Ver más productos"
          onClick={() => pista.current?.scrollBy({ left: pista.current.clientWidth * 0.8, behavior: 'smooth' })}>›</button>
      )}
    </div>
  );
}
