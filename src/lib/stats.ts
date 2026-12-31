// Estadísticas: visitas, productos vistos, clics a WhatsApp, qué buscan los clientes y qué agotados piden.
// El público solo puede INSERTAR (RLS); leer y borrar es solo para el admin.

import { supabase } from './supabase';

export type LogKind = 'busqueda' | 'consulta' | 'visita' | 'vista' | 'categoria' | 'whatsapp';

/** De dónde salió el clic a WhatsApp. */
export type WhatsAppSource = 'contacto' | 'compartir' | 'categoria' | 'pedido' | 'banner' | 'zinli';

export interface LogRow {
  id: number;
  created_at: string;
  kind: LogKind;
  term: string;
  code: string | null;
  results: number | null;
  device?: Device | null;
  visitor?: string | null;
  country?: string | null;
  region?: string | null;
}

export type Device = 'telefono' | 'pc' | 'tablet';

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
export function logEvent(kind: LogKind, term: string, extra: { code?: string; results?: number; always?: boolean; more?: () => Promise<Record<string, string | null>> } = {}) {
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
  const base = { kind, term: t, code: extra.code?.slice(0, 40) ?? null, results: extra.results ?? null };
  (extra.more ? extra.more().catch(() => ({})) : Promise.resolve({}))
    .then((more) => supabase.from('search_log').insert({ ...base, ...more }))
    .then(
      () => undefined,
      () => undefined,
    );
}

/** Teléfono, tablet o computador, según el navegador. */
export function deviceType(): Device {
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/Android/i.test(ua) && !/Mobi/i.test(ua))) return 'tablet';
  if (/Mobi|Android|iPhone|iPod/i.test(ua)) return 'telefono';
  return 'pc';
}

const VISITOR_KEY = 'dym-visitante';
/** Número anónimo y aleatorio de este navegador, para contar personas distintas. No identifica a nadie. */
function visitorId(): string | null {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = (crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).slice(0, 40);
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/** País y estado aproximados según la conexión (servicio gratuito geojs.io). Si falla, queda vacío. */
async function geo(): Promise<{ country: string | null; region: string | null }> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 4000);
  try {
    const r = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: ctl.signal });
    const j = (await r.json()) as { country?: string; region?: string };
    return { country: j.country?.slice(0, 60) || null, region: j.region?.slice(0, 60) || null };
  } catch {
    return { country: null, region: null };
  } finally {
    clearTimeout(timer);
  }
}

/** Una visita por sesión del navegador. */
export const logVisit = () =>
  logEvent('visita', 'tienda', {
    more: async () => ({ device: deviceType(), visitor: visitorId(), ...(await geo()) }),
  });

/** Producto visto (una vez por sesión para cada producto). */
export const logView = (code: string, name: string) => logEvent('vista', name, { code });

/** Categoría visitada (una vez por sesión para cada una). Con esto se ordena el menú. */
export const logCategory = (category: string) => logEvent('categoria', category);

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
