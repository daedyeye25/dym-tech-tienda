import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BannerCarousel from '../components/BannerCarousel';
import { useBanners } from '../lib/banners';
import ProductCard from '../components/ProductCard';
import RecentlyViewed from '../components/RecentlyViewed';
import Trust from '../components/Trust';
import { groupSizes, onePerGroup } from '../lib/variants';
import { isSoldOut } from '../lib/format';
import { categoriesOf, isMainCategory, useCatalog } from '../lib/useCatalog';

export default function Home() {
  const { data, error, loading } = useCatalog();
  const banners = useBanners();
  const [q, setQ] = useState('');
  const navigate = useNavigate();

  const { featured, offers, sizes, byCategory } = useMemo(() => {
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
    return { featured, offers: onePerGroup(offers).slice(0, 8), sizes: groupSizes(list), byCategory };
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

      <div className="contenedor">
        {error && <p className="aviso aviso-error">{error}</p>}
        {loading && <p className="cargando">Cargando productos…</p>}

        {featured.length > 0 && (
          <section className="seccion" aria-labelledby="t-dest">
            <div className="seccion-titulo">
              <h2 id="t-dest">Destacados</h2>
              <Link to="/catalogo">Ver todo</Link>
            </div>
            <div className="grilla carrusel">{featured.map((p) => <ProductCard key={p.code} p={p} variants={sizes.get(p.variant_group ?? '') ?? 1} />)}</div>
          </section>
        )}


        <RecentlyViewed />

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

        <Trust />
      </div>
    </>
  );
}
