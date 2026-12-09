// Estadísticas: visitas, productos vistos, clics a WhatsApp, qué buscan los clientes y qué agotados piden.
// El público solo puede INSERTAR (RLS); leer y borrar es solo para el admin.

import { supabase } from './supabase';

export type LogKind = 'busqueda' | 'consulta' | 'visita' | 'vista' | 'whatsapp';

/** De dónde salió el clic a WhatsApp. */
export type WhatsAppSource = 'contacto' | 'compartir' | 'categoria' | 'pedido' | 'banner';

export interface LogRow {
  id: number;
  created_at: string;
  kind: LogKind;
  term: string;
  code: string | null;
  results: number | null;
}

const SEEN_KEY = 'dym-busquedas-vistas';
const ADMIN_KEY = 'dym-admin';

/** El equipo donde el admin entró al panel no suma en las estadísticas. */
export function markAdminDevice() {
  try {
    localStorage.setItem(ADMIN_KEY, '1');
  } catch {
    /* sin almacenamiento */
  }
}
function isAdminDevice() {
  try {
    return localStorage.getItem(ADMIN_KEY) === '1';
  } catch {
    return false;
  }
}

/** Normaliza el texto buscado para agrupar: minúsculas y espacios simples. */
export const normTerm = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 100);

/** Registra una búsqueda o consulta, una sola vez por visita para cada texto. Nunca rompe la página. */
export function logEvent(kind: LogKind, term: string, extra: { code?: string; results?: number; always?: boolean } = {}) {
  const t = normTerm(term);
  if (t.length < 2) return;
  if (window.location.hash.startsWith('#/admin') || isAdminDevice()) return; // el admin no cuenta
  const key = `${kind}|${extra.code ?? t}`;
  if (!extra.always) try {
    const seen: string[] = JSON.parse(sessionStorage.getItem(SEEN_KEY) || '[]');
    if (seen.includes(key)) return;
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen, key].slice(-200)));
  } catch {
    /* sin almacenamiento: se registra igual */
  }
  supabase
    .from('search_log')
    .insert({ kind, term: t, code: extra.code?.slice(0, 40) ?? null, results: extra.results ?? null })
    .then(
      () => undefined,
      () => undefined,
    );
}

/** Una visita por sesión del navegador. */
export const logVisit = () => logEvent('visita', 'tienda');

/** Producto visto (una vez por sesión para cada producto). */
export const logView = (code: string, name: string) => logEvent('vista', name, { code });

/** Cada clic a WhatsApp cuenta (no se agrupa por sesión). */
export const logWhatsApp = (source: WhatsAppSource, code?: string) => logEvent('whatsapp', source, { code, always: true });

/** Cuenta por un campo cualquiera, de más a menos. */
export function countBy<T>(rows: T[], key: (r: T) => string): [string, number][] {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

/** Registros entre dos fechas (ISO), los más nuevos primero. */
export async function fetchLog(fromIso: string | null, toIso: string | null, max = 10000): Promise<LogRow[]> {
  const out: LogRow[] = [];
  for (let from = 0; from < max; from += 1000) {
    let q = supabase.from('search_log').select('*').order('created_at', { ascending: false }).range(from, from + 999);
    if (fromIso) q = q.gte('created_at', fromIso);
    if (toIso) q = q.lt('created_at', toIso);
    const { data, error } = await q;
    if (error) throw error;
    out.push(...((data ?? []) as LogRow[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export interface TermStat {
  term: string;
  count: number;
  last: string;
  results: number | null; // resultados de la búsqueda más reciente
  code: string | null;
}

/** Agrupa por texto (o por código en las consultas), de más a menos veces. */
export function topTerms(rows: LogRow[], kind: LogKind): TermStat[] {
  const m = new Map<string, TermStat>();
  for (const r of rows) {
    if (r.kind !== kind) continue;
    const key = kind === 'consulta' || kind === 'vista' ? r.code ?? r.term : r.term;
    const s = m.get(key);
    if (s) s.count++;
    else m.set(key, { term: r.term, count: 1, last: r.created_at, results: r.results, code: r.code });
  }
  return [...m.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last));
}
