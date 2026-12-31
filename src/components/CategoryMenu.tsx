import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ZINLI } from '../config';
import type { MenuItem } from '../lib/categories';

const url = (c: string) => c === ZINLI.name ? ZINLI.path : `/catalogo?cat=${encodeURIComponent(c)}`;

/**
 * Barra de categorías: una sola fila, con flechas a los lados cuando hay más (sirve con cualquier cantidad).
 * Una principal con subcategorías abre su lista desplegable. `current`: categoría abierta, '' = todo el catálogo.
 */
export default function CategoryMenu({ menu, current }: { menu: MenuItem[]; current: string | null }) {
  const nav = useRef<HTMLElement>(null);
  const fila = useRef<HTMLDivElement>(null);
  const [antes, setAntes] = useState(false);
  const [despues, setDespues] = useState(false);
  const [abierta, setAbierta] = useState<{ name: string; left: number } | null>(null);
  const { pathname, search } = useLocation();
  const item = menu.find((m) => m.name === abierta?.name);

  // Flechas: solo hacia donde quedan categorías por ver.
  function medir() {
    const el = fila.current;
    if (!el) return;
    setAntes(el.scrollLeft > 4);
    setDespues(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  }
  useEffect(() => {
    medir();
    const ro = new ResizeObserver(() => { medir(); setAbierta(null); });
    if (fila.current) ro.observe(fila.current);
    return () => ro.disconnect();
  }, [menu]);

  const correr = (d: -1 | 1) => fila.current?.scrollBy({ left: d * fila.current.clientWidth * 0.7, behavior: 'smooth' });

  // La categoría abierta queda a la vista.
  useEffect(() => {
    const el = fila.current;
    const activa = el?.querySelector<HTMLElement>('.activa');
    if (!el || !activa) return;
    const f = el.getBoundingClientRect();
    const a = activa.getBoundingClientRect();
    if (a.left < f.left + 36 || a.right > f.right - 36) el.scrollLeft += a.left - f.left - 48;
  }, [menu, current]);

  // La lista se cierra al navegar, al tocar fuera y con Escape.
  useEffect(() => setAbierta(null), [pathname, search]);
  useEffect(() => {
    if (!abierta) return;
    const fuera = (e: PointerEvent) => !nav.current?.contains(e.target as Node) && setAbierta(null);
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierta(null);
      nav.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
    };
    document.addEventListener('pointerdown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierta]);

  function alternar(name: string, boton: HTMLElement) {
    if (abierta?.name === name) return setAbierta(null);
    const caja = nav.current!.getBoundingClientRect();
    const left = Math.max(12, Math.min(boton.getBoundingClientRect().left - caja.left, caja.width - 252));
    setAbierta({ name, left });
  }

  return (
    <nav className="menu-categorias" aria-label="Categorías" ref={nav}>
      <div className="contenedor">
        <div className="menu-pista">
          {antes && <button type="button" className="menu-flecha menu-flecha-izq" aria-label="Ver categorías anteriores" onClick={() => correr(-1)}>‹</button>}
          <div className="menu-lista" ref={fila} onScroll={() => { medir(); setAbierta(null); }}>
            <Link to="/catalogo" className={current === '' ? 'activa' : ''}>Todo</Link>
            {menu.map((m) => {
              const activa = current === m.name || (current !== null && m.subs.includes(current)) ? 'activa' : '';
              return m.subs.length === 0
                ? <Link key={m.name} to={url(m.name)} className={activa}>{m.name}</Link>
                : (
                  <button key={m.name} type="button" className={activa} aria-expanded={abierta?.name === m.name} aria-controls="submenu-categorias" onClick={(e) => alternar(m.name, e.currentTarget)}>
                    {m.name} <span aria-hidden="true">▾</span>
                  </button>
                );
            })}
          </div>
          {despues && <button type="button" className="menu-flecha menu-flecha-der" aria-label="Ver más categorías" onClick={() => correr(1)}>›</button>}
        </div>
      </div>
      {item && abierta && (
        <div className="submenu" id="submenu-categorias" style={{ left: abierta.left }}>
          <Link to={url(item.name)} className={current === item.name ? 'activa' : ''}><b>Ver todo en {item.name}</b></Link>
          {item.subs.map((s) => <Link key={s} to={url(s)} className={current === s ? 'activa' : ''}>{s}</Link>)}
        </div>
      )}
    </nav>
  );
}
