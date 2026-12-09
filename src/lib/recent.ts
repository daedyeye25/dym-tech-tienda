// "Vistos recientemente": los últimos productos que abrió el cliente, solo en su navegador.
import { useSyncExternalStore } from 'react';

const KEY = 'dym-vistos';
const MAX = 12;
const listeners = new Set<() => void>();

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX) : [];
  } catch {
    return [];
  }
}

let cache = read();

/** Pone el producto al principio de la lista (sin repetir). */
export function rememberView(code: string) {
  const next = [code, ...cache.filter((c) => c !== code)].slice(0, MAX);
  if (next.join() === cache.join()) return;
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* sin almacenamiento: solo dura esta visita */
  }
  listeners.forEach((l) => l());
}

export function useRecentCodes(): string[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => cache,
  );
}
