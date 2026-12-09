import { logWhatsApp } from '../lib/stats';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Banner } from '../lib/banners';
import { largeUrl } from '../lib/images';

const INTERVALO = 5500;

function BannerLink({ link, className, children }: { link: string; className: string; children: React.ReactNode }) {
  if (!link) return <span className={className}>{children}</span>;
  if (link.startsWith('/')) return <Link to={link} className={className}>{children}</Link>;
  return <a href={link} className={className} target="_blank" rel="noopener noreferrer" onClick={() => link.includes('whatsapp.com') && logWhatsApp('banner')}>{children}</a>;
}

/** Una diapositiva: texto a la izquierda y foto a la derecha (o el logo si no tiene foto). */
export function Slide({ b, eager = false }: { b: Pick<Banner, 'title' | 'subtitle' | 'button_text' | 'link' | 'image' | 'image_mobile' | 'mode' | 'theme'>; eager?: boolean }) {
  if (b.mode === 'imagen') {
    return (
      <BannerLink link={b.link} className="banner banner-imagen">
        <picture>
          {b.image_mobile && <source media="(max-width: 759px)" srcSet={largeUrl(b.image_mobile)} />}
          {b.image ? <img src={largeUrl(b.image)} alt={b.title} loading="eager" fetchPriority={eager ? 'high' : 'low'} /> : <span className="banner-sin-imagen">{b.title}</span>}
        </picture>
      </BannerLink>
    );
  }
  return (
    <BannerLink link={b.link} className={`banner banner-${b.theme}`}>
      <div className="banner-texto">
        <h2 className="banner-titulo">{b.title}</h2>
        {b.subtitle && <p className="banner-sub">{b.subtitle}</p>}
        {b.button_text && <span className="btn btn-primario banner-boton">{b.button_text}</span>}
      </div>
      <div className="banner-foto">
        {b.image ? (
          <img src={largeUrl(b.image)} alt="" loading="eager" fetchPriority={eager ? 'high' : 'low'} />
        ) : (
          <img className="banner-logo" src={b.theme === 'claro' ? './logo-horizontal-oscuro.png' : './logo-horizontal.png'} alt="" />
        )}
      </div>
    </BannerLink>
  );
}

/** Carrusel de la portada: pasa solo, se puede deslizar con el dedo, flechas y puntos. */
export default function BannerCarousel({ banners }: { banners: Banner[] }) {
  const pista = useRef<HTMLDivElement>(null);
  const [actual, setActual] = useState(0);
  const [pausa, setPausa] = useState(false);
  const n = banners.length;

  function ir(i: number) {
    const el = pista.current;
    if (!el) return;
    const k = (i + n) % n;
    // Del último vuelve al primero de golpe (sin recorrer todos los banners en reversa).
    const wrap = Math.abs(k - actual) > 1;
    el.scrollTo({ left: k * el.clientWidth, behavior: wrap ? 'auto' : 'smooth' });
  }

  useEffect(() => {
    if (n < 2 || pausa || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => ir(actual + 1), INTERVALO);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actual, pausa, n]);

  function onScroll() {
    const el = pista.current;
    if (el) setActual(Math.round(el.scrollLeft / el.clientWidth));
  }

  return (
    <section
      className="carrusel-banners"
      aria-roledescription="carrusel"
      aria-label="Promociones"
      onMouseEnter={() => setPausa(true)}
      onMouseLeave={() => setPausa(false)}
      onFocus={() => setPausa(true)}
      onBlur={() => setPausa(false)}
      onTouchStart={() => setPausa(true)}
    >
      <div className="carrusel-pista" ref={pista} onScroll={onScroll}>
        {banners.map((b, i) => (
          <div className="carrusel-slide" key={b.id} role="group" aria-roledescription="diapositiva" aria-label={`${i + 1} de ${n}`}>
            <Slide b={b} eager={i === 0} />
          </div>
        ))}
      </div>
      {n > 1 && (
        <>
          <button type="button" className="carrusel-flecha izq" aria-label="Anterior" onClick={() => ir(actual - 1)}>‹</button>
          <button type="button" className="carrusel-flecha der" aria-label="Siguiente" onClick={() => ir(actual + 1)}>›</button>
          <div className="carrusel-puntos">
            {banners.map((b, i) => (
              <button key={b.id} type="button" className={i === actual ? 'activo' : ''} aria-label={`Ir a la promoción ${i + 1}`} aria-current={i === actual} onClick={() => ir(i)} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
