import { Link } from 'react-router-dom';
import { STORE } from '../config';

const pending = (s: string) => !s || s.startsWith('[');

export default function Footer() {
  const socials = Object.entries(STORE.social).filter(([, url]) => url);
  return (
    <footer className="footer">
      <div className="contenedor footer-grid">
        <div>
          <h3>DYM TECH</h3>
          <p>
            Tienda física en {STORE.city}, Yaracuy.
            {!pending(STORE.address) && <><br />{STORE.address}</>}
            <br />Envíos a toda Venezuela.
          </p>
        </div>
        <div>
          <h3>Contacto</h3>
          <p>
            <a href={`https://wa.me/${STORE.whatsapp}`} target="_blank" rel="noopener noreferrer">WhatsApp +{STORE.whatsapp}</a>
          </p>
          {socials.length > 0 && (
            <p className="row">
              {socials.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer" style={{ textTransform: 'capitalize' }}>{name}</a>
              ))}
            </p>
          )}
        </div>
        <div>
          <h3>Información</h3>
          <p>Precios en dólares (USD). El pedido se confirma por WhatsApp; el envío se cotiza aparte.</p>
          {STORE.warranty && <p><b>Garantía y devoluciones:</b> {STORE.warranty}</p>}
          <p className="small"><Link to="/admin">Administración</Link></p>
        </div>
      </div>
    </footer>
  );
}
