import { Link } from 'react-router-dom';
import { STORE } from '../config';

const pending = (s: string) => !s || s.startsWith('[');
/** 584125032900 -> +58 412-5032900 */
const phoneLabel = (d: string) => (d.startsWith('58') && d.length === 12 ? `+58 ${d.slice(2, 5)}-${d.slice(5)}` : `+${d}`);
/** https://www.instagram.com/dym_tech/ -> @dym_tech */
const handle = (url: string) => '@' + url.replace(/\/+$/, '').split('/').pop();

export default function Footer() {
  const socials = Object.entries(STORE.social).filter(([, url]) => url);
  return (
    <footer className="footer">
      <div className="contenedor footer-grid">
        <div>
          <h3>{STORE.legalName}</h3>
          <p>
            RIF {STORE.rif}
            <br />Tienda física en {STORE.city}, Yaracuy.
            <br />Envíos a toda Venezuela.
          </p>
        </div>
        <div>
          <h3>Contacto</h3>
          {!pending(STORE.address) && <p>📍 {STORE.address}</p>}
          <p>
            <a href={`https://api.whatsapp.com/send?phone=${STORE.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp {phoneLabel(STORE.whatsapp)}</a>
          </p>
        </div>
        <div>
          <h3>Información</h3>
          <p>Precios en dólares (USD). El pedido se confirma por WhatsApp; el envío se cotiza aparte.</p>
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
          <p className="small"><Link to="/admin">Administración</Link></p>
        </div>
      </div>
    </footer>
  );
}
