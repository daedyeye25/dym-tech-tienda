// Estadísticas: qué buscan los clientes y qué productos agotados piden.
// El público solo puede INSERTAR (RLS); leer y borrar es solo para el admin.

import { supabase } from './supabase';

export type LogKind = 'busqueda' | 'consulta';

export interface LogRow {
  id: number;
  created_at: string;
  kind: LogKind;
  term: string;
  code: string | null;
  results: number | null;
}

const SEEN_KEY = 'dym-busquedas-vistas';

/** Normaliza el texto buscado para agrupar: minúsculas y espacios simples. */
export const normTerm = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 100);

/** Registra una búsqueda o consulta, una sola vez por visita para cada texto. Nunca rompe la página. */
export function logEvent(kind: LogKind, term: string, extra: { code?: string; results?: number } = {}) {
  const t = normTerm(term);
  if (t.length < 2) return;
  const key = `${kind}|${extra.code ?? t}`;
  try {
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
    const key = kind === 'consulta' ? r.code ?? r.term : r.term;
    const s = m.get(key);
    if (s) s.count++;
    else m.set(key, { term: r.term, count: 1, last: r.created_at, results: r.results, code: r.code });
  }
  return [...m.values()].sort((a, b) => b.count - a.count || b.last.localeCompare(a.last));
}
