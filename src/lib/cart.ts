// Carrito guardado en localStorage. Pequeño "store" sin librerías.

import { useSyncExternalStore } from 'react';
import { maxUnits } from './format';
import { fetchLive } from './products';

export interface CartItem {
  code: string;
  name: string;
  qty: number;
  stock: number;
  price_max: number | null;
  price_offer: number | null;
  thumb?: string; // ruta de la miniatura
  consulta?: boolean; // agotado: el cliente pregunta por disponibilidad o fecha de llegada
}

export interface CartNotice {
  code: string;
  name: string;
  text: string;
}

const KEY = 'dym-carrito-v1';

/** Máximo de unidades que se pueden pedir en una consulta de un producto agotado. */
export const CONSULTA_MAX = 10;

/** Unidades que admite la línea: el stock, o hasta CONSULTA_MAX si es consulta. */
export const lineLimit = (i: Pick<CartItem, 'stock' | 'consulta'>) => (i.consulta ? CONSULTA_MAX : maxUnits(i.stock));
let items: CartItem[] = load();
const listeners = new Set<() => void>();

function load(): CartItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as CartItem[]) : [];
    return Array.isArray(parsed) ? parsed.filter((i) => i && typeof i.code === 'string' && i.qty > 0) : [];
  } catch {
    return [];
  }
}

function save(next: CartItem[]) {
  items = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* modo privado: el carrito vive solo en esta pestaña */
  }
  listeners.forEach((l) => l());
}

// Sincroniza entre pestañas.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      items = load();
      listeners.forEach((l) => l());
    }
  });
}

export const cart = {
  get: () => items,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /** Agrega unidades sin pasar del stock. Si está agotado, queda como consulta. Devuelve cuántas quedaron en el carrito. */
  add(p: Omit<CartItem, 'qty' | 'consulta'>, qty = 1): number {
    const consulta = maxUnits(p.stock) <= 0;
    const limit = lineLimit({ stock: p.stock, consulta });
    const current = items.find((i) => i.code === p.code);
    const newQty = Math.min(limit, (current?.qty ?? 0) + qty);
    const line = { ...p, consulta: consulta || undefined, qty: newQty };
    if (current) save(items.map((i) => (i.code === p.code ? line : i)));
    else save([...items, line]);
    return newQty;
  },
  setQty(code: string, qty: number) {
    save(
      items
        .map((i) => (i.code === code ? { ...i, qty: Math.max(0, Math.min(lineLimit(i), Math.floor(qty))) } : i))
        .filter((i) => i.qty > 0),
    );
  },
  remove(code: string) {
    save(items.filter((i) => i.code !== code));
  },
  clear() {
    save([]);
  },
  /** Revisa stock y precios actuales. Ajusta cantidades y devuelve avisos. */
  async revalidate(): Promise<CartNotice[]> {
    if (!items.length) return [];
    const live = await fetchLive(items.map((i) => i.code));
    const byCode = new Map(live.map((p) => [p.code, p]));
    const notices: CartNotice[] = [];
    const next: CartItem[] = [];
    for (const i of items) {
      const p = byCode.get(i.code);
      if (!p || !p.visible) {
        notices.push({ code: i.code, name: i.name, text: 'ya no está disponible y se quitó del carrito' });
        continue;
      }
      const limit = maxUnits(p.stock);
      const fresh = { ...i, name: p.name, stock: Number(p.stock), price_max: p.price_max, price_offer: p.price_offer };
      if (limit <= 0) {
        // Agotado: queda como consulta de disponibilidad en vez de desaparecer.
        if (!i.consulta) notices.push({ code: i.code, name: p.name, text: 'se agotó; quedó como consulta de disponibilidad' });
        next.push({ ...fresh, consulta: true, qty: Math.min(i.qty, CONSULTA_MAX) });
        continue;
      }
      if (i.consulta) {
        const qty = Math.min(i.qty, limit);
        notices.push({ code: i.code, name: p.name, text: 'ya está disponible; ahora puedes comprarlo' });
        next.push({ ...fresh, consulta: undefined, qty });
        continue;
      }
      let qty = i.qty;
      if (qty > limit) {
        qty = limit;
        notices.push({ code: i.code, name: p.name, text: `solo quedan ${limit}; se ajustó la cantidad` });
      }
      if (Number(p.price_offer) !== Number(i.price_offer) || Number(p.price_max) !== Number(i.price_max)) {
        notices.push({ code: i.code, name: p.name, text: 'cambió de precio; ya está actualizado' });
      }
      next.push({ ...i, name: p.name, stock: Number(p.stock), price_max: p.price_max, price_offer: p.price_offer, qty });
    }
    save(next);
    return notices;
  },
};

export function useCart(): CartItem[] {
  return useSyncExternalStore(cart.subscribe, cart.get, cart.get);
}

export function useCartCount(): number {
  return useCart().reduce((t, i) => t + i.qty, 0);
}
