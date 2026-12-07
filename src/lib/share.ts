import { useSyncExternalStore } from 'react';
import { STORE } from '../config';
import { usd } from './format';

// api.whatsapp.com y no wa.me: la redirección de wa.me rompe los emojis.
const WA = 'https://api.whatsapp.com/send';

/** Dirección pública de un producto, sin parámetros de prueba (?v=…) ni nada de la sesión. */
export function productUrl(code: string): string {
  return `${window.location.origin}${window.location.pathname}#/producto/${encodeURIComponent(code)}`;
}

export interface ShareProduct {
  code: string;
  name: string;
  price_max: number | null;
  price_offer: number | null;
}

/** Texto para compartir un producto: nombre, precios (primero transferencia) y el enlace. */
export function shareText(p: ShareProduct): string {
  const lines = [`🛍️ *${p.name}*`];
  const t = p.price_max ?? p.price_offer;
  if (t !== null) lines.push(`💳 Transferencia: ${usd(t)}`);
  if (p.price_offer !== null) lines.push(`💵 Divisa / USDT: ${usd(p.price_offer)}`);
  lines.push('', `Míralo en ${STORE.name} 👇`, productUrl(p.code));
  return lines.join('\n');
}

/** Abre WhatsApp para elegir a quién enviárselo (sin número: la persona escoge el chat). */
export const shareLink = (p: ShareProduct) => `${WA}?text=${encodeURIComponent(shareText(p))}`;

/** Enlace de una categoría completa (sin filtros ni búsqueda). */
export const categoryUrl = (cat: string) =>
  `${window.location.origin}${window.location.pathname}#/catalogo?cat=${encodeURIComponent(cat)}`;

/** Compartir por WhatsApp una categoría completa. */
export function categoryShareLink(cat: string, count?: number): string {
  const lines = [`🛍️ *${cat}* en ${STORE.name}`];
  if (count) lines.push(count === 1 ? '1 producto disponible' : `${count} productos disponibles`);
  lines.push('', 'Mira toda la categoría aquí 👇', categoryUrl(cat));
  return `${WA}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/** Conversación con la tienda; si el cliente está viendo un producto, el mensaje lo menciona. */
export function contactLink(product?: { code: string; name: string } | null): string {
  const text = product
    ? `¡Hola ${STORE.name}! 😊 Vi su tienda web y me interesa este producto:\n*${product.name}* (Cód. ${product.code})\n${productUrl(product.code)}\n\n¿Me ayudan a escoger y me dan más información?`
    : `¡Hola ${STORE.name}! 😊 Vi su tienda web y quiero que me ayuden a escoger el producto ideal para mí.`;
  return `${WA}?phone=${STORE.whatsapp}&text=${encodeURIComponent(text)}`;
}

// El botón flotante sabe qué producto se está viendo gracias a este pequeño estado compartido.
let current: { code: string; name: string } | null = null;
const listeners = new Set<() => void>();
export function setContactProduct(p: { code: string; name: string } | null) {
  if (current?.code === p?.code && current?.name === p?.name) return;
  current = p;
  listeners.forEach((l) => l());
}
export function useContactProduct() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}
