import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BannerCarousel from '../components/BannerCarousel';
import { useBanners } from '../lib/banners';
import ProductCard from '../components/ProductCard';
import { groupSizes, onePerGroup } from '../lib/variants';
import { isSoldOut } from '../lib/format';
import { categoriesOf, isMainCategory, useCatalog } from '../lib/useCatalog';

const icon = (d: string) => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

const BENEFITS = [
  { title: 'Envíos a toda Venezuela', text: 'Por MRW o ZOOM, o retira en tienda', icon: icon('M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01') },
  { title: 'Paga como prefieras', text: 'Transferencia, divisa o USDT', icon: icon('M3 6h18v12H3zM3 10h18M7 15h3') },
  { title: 'Compra a cuotas', text: 'Con Krece o Cashea en productos seleccionados', icon: icon('M12 3v18M17 7H9.5a3 3 0 0 0 0 6h5a3 3 0 0 1 0 6H6') },
  { title: 'Atención por WhatsApp', text: 'Te confirmamos tu pedido al instante', icon: icon('M21 12a8 8 0 0 1-11.6 7.1L4 20l1-5A8 8 0 1 1 21 12z') },
];

export default function Home() {
  const { data, error, loading } = useCatalog();
  const banners = useBanners();
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  const { featured, offers, categories, sizes, byCategory } = useMemo(() => {
    const list = data ?? [];
    const available = list.filter((p) => !isSoldOut(p.stock));
    const featured = onePerGroup(available.filter((p) => p.featured)).slice(0, 8);
    const offers = available
      .filter((p) => p.price_max && p.price_offer && Number(p.price_offer) < Number(p.price_max))
      .sort((a, b) => Number(b.price_max) - Number(b.price_offer) - (Number(a.price_max) - Number(a.price_offer)));
    // Un apartado por categoría: hasta 4 productos con stock (una tarjeta por grupo de variantes).
    const byCategory = categoriesOf(list)
      .map((c) => ({ category: c, items: onePerGroup(available.filter((p) => p.category === c)).slice(0, isMainCategory(c) ? 8 : 4) }))
      .filter((s) => s.items.length > 0);
    // Teléfonos es lo principal: su apartado va primero, justo después de Destacados, y muestra más productos.
    return { featured, offers: onePerGroup(offers).slice(0, 8), categories: categoriesOf(list), sizes: groupSizes(list), byCategory };
  }, [data]);

  function search(e: FormEvent) {
    e.preventDefault();
    navigate(`/catalogo?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <>
      <h1 className="visually-hidden">DYM TECH, tienda de tecnología en Yaritagua</h1>
      {banners === null && <div className="carrusel-banners carrusel-cargando" aria-hidden="true" />}
      {banners && banners.length > 0 && <BannerCarousel banners={banners} />}
      {banners && banners.length === 0 && (
      <section className="hero">
        <div className="contenedor hero-inner">
          <img src="./logo-horizontal.png" alt="DYM TECH" width="340" height="101" />
          <p className="eslogan">Somos más que tecnología</p>
          <p>Arma tu pedido y envíalo por WhatsApp. Retira en nuestra tienda en Yaritagua o recibe en toda Venezuela.</p>
          <form className="buscador" role="search" onSubmit={search}>
            <label htmlFor="buscar-inicio" className="visually-hidden">Buscar productos</label>
            <input id="buscar-inicio" className="input" type="search" placeholder="¿Qué estás buscando?" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn btn-primario" type="submit">Buscar</button>
          </form>
        </div>
      </section>
      )}

      <section className="beneficios" aria-label="Por qué comprar en DYM TECH">
        <div className="contenedor beneficios-grid">
          {BENEFITS.map((b) => (
            <div className="beneficio" key={b.title}>
              <span className="beneficio-icono" aria-hidden="true">{b.icon}</span>
              <div><b>{b.title}</b><span>{b.text}</span></div>
            </div>
          ))}
        </div>
      </section>

      <div className="contenedor">
        {error && <p className="aviso aviso-error">{error}</p>}
        {loading && <p className="cargando">Cargando productos…</p>}

        {categories.length > 0 && (
          <section className="seccion" aria-labelledby="t-cat">
            <h2 id="t-cat" className="titulo-centro">Categorías</h2>
            <div className="categorias-grid">
              {categories.map((c) => (
                <Link key={c} className="categoria" to={`/catalogo?cat=${encodeURIComponent(c)}`}>{c}</Link>
              ))}
            </div>
          </section>
        )}

        {featured.length > 0 && (
          <section className="seccion" aria-labelledby="t-dest">
            <div className="seccion-titulo">
              <h2 id="t-dest">Destacados</h2>
              <Link to="/catalogo">Ver todo</Link>
            </div>
            <div className="grilla carrusel">{featured.map((p) => <ProductCard key={p.code} p={p} variants={sizes.get(p.variant_group ?? '') ?? 1} />)}</div>
          </section>
        )}


        {byCategory.map(({ category, items }, i) => (
          <section className="seccion" aria-labelledby={`t-c${i}`} key={category}>
            <div className="seccion-titulo">
              <h2 id={`t-c${i}`}>{category}</h2>
              <Link to={`/catalogo?cat=${encodeURIComponent(category)}`}>{isMainCategory(category) ? 'Ver todos' : 'Ver todo'}</Link>
            </div>
            <div className="grilla carrusel">{items.map((p) => <ProductCard key={p.code} p={p} variants={sizes.get(p.variant_group ?? '') ?? 1} />)}</div>
          </section>
        ))}

        {offers.length > 0 && (
          <section className="seccion" aria-labelledby="t-of">
            <div className="seccion-titulo">
              <h2 id="t-of">Ofertas en divisa / USDT</h2>
              <Link to="/catalogo?orden=ahorro">Ver más</Link>
            </div>
            <div className="grilla carrusel">{offers.map((p) => <ProductCard key={p.code} p={p} variants={sizes.get(p.variant_group ?? '') ?? 1} />)}</div>
          </section>
        )}

        {data && data.length === 0 && <p className="aviso">Pronto verás aquí nuestros productos.</p>}
      </div>
    </>
  );
}
