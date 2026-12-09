import { REVIEWS, STORE } from '../config';
import { useStorePhotos } from '../lib/storePhotos';
import { siteOrStorageUrl } from '../lib/images';

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
const label12 = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`;
};

/** Día y minutos actuales en Venezuela (UTC-4, sin horario de verano), sin importar dónde esté el visitante. */
function nowInVenezuela() {
  const d = new Date(Date.now() - 4 * 3600 * 1000);
  return { day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

function openStatus() {
  const { day, min } = nowInVenezuela();
  const today = STORE.hours.find((h) => (h.days as readonly number[]).includes(day));
  if (today && min >= toMin(today.open) && min < toMin(today.close)) return { open: true, text: `Abierto ahora · cierra a las ${label12(today.close)}` };
  if (today && min < toMin(today.open)) return { open: false, text: `Cerrado ahora · abre hoy a las ${label12(today.open)}` };
  return { open: false, text: 'Cerrado ahora' };
}

/** Bloque de confianza de la portada: horario, dirección, calificación y opiniones reales de Google. */
export default function Trust() {
  const status = openStatus();
  const photos = useStorePhotos();
  return (
    <section className="seccion" aria-labelledby="t-confianza">
      <div className="seccion-titulo">
        <h2 id="t-confianza">Visítanos en Yaritagua</h2>
      </div>
      {STORE.shipped && <p className="confianza-envios">📦 <b>{STORE.shipped}</b> a toda Venezuela.</p>}
      {photos.length > 0 && (
        <div className="tienda-fotos" aria-label="Fotos de la tienda">
          {photos.map((p) => (
            <figure key={p.id} className="tienda-foto">
              <img src={siteOrStorageUrl(p.image.large)} alt={p.caption || 'Foto de DYM TECH'} loading="lazy" decoding="async" />
              {p.caption && <figcaption>{p.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      <div className="confianza">
        <div className="confianza-caja">
          <p className="confianza-nota">
            <b>{STORE.googleRating.score}</b> <span className="estrellas" aria-label={`${STORE.googleRating.score} de 5 estrellas`}>★★★★★</span>
          </p>
          <p className="small muted">{STORE.googleRating.count} opiniones en Google</p>
          <h3>Horario</h3>
          <p className={`confianza-estado${status.open ? ' abierto' : ''}`}>{status.text}</p>
          <ul className="confianza-horas">
            {STORE.hours.map((h) => (
              <li key={h.label}><span>{h.label}</span><span>{label12(h.open)} – {label12(h.close)}</span></li>
            ))}
          </ul>
          <p>📍 {STORE.address}</p>
          <div className="confianza-botones">
            <a className="btn btn-primario btn-chico" href={STORE.mapsUrl} target="_blank" rel="noopener noreferrer">Cómo llegar</a>
            <a className="btn btn-secundario btn-chico" href={STORE.googleUrl} target="_blank" rel="noopener noreferrer">Ver en Google</a>
          </div>
        </div>
        <div className="confianza-opiniones">
          {REVIEWS.map((r) => (
            <figure key={r.name} className="confianza-opinion">
              <span className="estrellas" aria-hidden="true">★★★★★</span>
              <blockquote>“{r.text}”</blockquote>
              <figcaption>{r.name} · Opinión en Google</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
