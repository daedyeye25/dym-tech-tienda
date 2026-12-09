import { useLocation } from 'react-router-dom';
import { contactLink, useContactProduct } from '../lib/share';
import { logWhatsApp } from '../lib/stats';

export const WhatsAppIcon = ({ size = 28 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d="M16.04 3C9.4 3 4 8.4 4 15.04c0 2.12.55 4.19 1.6 6.01L4 28l7.1-1.86a12 12 0 0 0 4.94 1.06h.01C22.68 27.2 28 21.8 28 15.17 28 8.4 22.68 3 16.04 3zm0 21.9h-.01a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.87 9.87 0 0 1-1.52-5.23c0-5.46 4.45-9.9 9.92-9.9 5.46 0 9.9 4.44 9.9 9.9 0 5.46-4.44 9.86-9.91 9.86zm5.43-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z" />
  </svg>
);

/** Botón flotante abajo a la derecha: abre WhatsApp con un mensaje listo para iniciar la conversación. */
export default function FloatingWhatsApp() {
  const { pathname } = useLocation();
  const product = useContactProduct();
  if (pathname.startsWith('/admin')) return null;
  return (
    <a
      className="whatsapp-flotante"
      href={contactLink(pathname.startsWith('/producto/') ? product : null)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contáctanos por WhatsApp"
      onClick={() => logWhatsApp('contacto', pathname.startsWith('/producto/') ? product?.code : undefined)}
    >
      <WhatsAppIcon />
      <span className="whatsapp-flotante-texto">Contáctanos</span>
    </a>
  );
}
