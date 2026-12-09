import { useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { STORE } from '../config';

const pending = (s: string) => !s || s.startsWith('[');
/** 584125032900 -> +58 412-5032900 */
const phoneLabel = (d: string) => (d.startsWith('58') && d.length === 12 ? `+58 ${d.slice(2, 5)}-${d.slice(5)}` : `+${d}`);
/** https://www.instagram.com/dym_tech/ -> @dym_tech */
const handle = (url: string) => '@' + url.replace(/\/+$/, '').split('/').pop();

export default function Footer() {
  const socials = Object.entries(STORE.social).filter(([, url]) => url);
  const navigate = useNavigate();
  const enInicio = useLocation().pathname === '/';
  // Acceso oculto al panel: 5 toques seguidos (en menos de 3 s) sobre el nombre de la empresa.
  const taps = useRef<number[]>([]);
  function tap() {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 3000), now];
    if (taps.current.length >= 5) {
      taps.current = [];
      navigate('/admin');
    }
  }
  return (
    <footer className="footer">
      <div className="contenedor footer-grid">
        <div>
          <h3 onClick={tap} style={{ userSelect: 'none', WebkitTapHighlightColor: 'transparent' }}>{STORE.legalName}</h3>
          <p>RIF {STORE.rif}</p>
        </div>
        <div>
          <h3>Contacto</h3>
          {!pending(STORE.address) && !enInicio && (
            <p>
              <a href={STORE.mapsUrl} target="_blank" rel="noopener noreferrer">📍 {STORE.address}</a>
            </p>
          )}
          <p>
            <a href={`https://api.whatsapp.com/send?phone=${STORE.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp {phoneLabel(STORE.whatsapp)}</a>
          </p>
        </div>
        <div>
          <h3>Información</h3>
          <p>Precios en dólares (USD). El pedido se confirma por WhatsApp; el envío se cotiza aparte.</p>
          <p>Cuidado con cuentas falsas: solo atendemos por este WhatsApp y por nuestro Instagram.</p>
          {STORE.warranty && <p><b>Garantía y devoluciones:</b> {STORE.warranty}</p>}
          {socials.length > 0 && (
            <p className="row" style={{ flexWrap: 'wrap' }}>
              {socials.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer">
                  {name === 'instagram' ? `Instagram ${handle(url)}` : name.charAt(0).toUpperCase() + name.slice(1)}
                </a>
              ))}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
