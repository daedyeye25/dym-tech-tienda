// Menú de categorías: principales, subcategorías y orden por visitas.
// Las categorías vienen del Excel. En el panel (pestaña "Categorías") se meten unas dentro de otra;
// la principal puede ser una categoría del Excel o un nombre nuevo. Hay un solo nivel.

import { useEffect, useMemo, useState } from 'react';
import { ZINLI } from '../config';
import { supabase } from './supabase';
import type { ProductListItem } from './types';
import { categoriesOf, MAIN_CATEGORY } from './useCatalog';

/** Subcategoría → categoría principal. */
export type Parents = Map<string, string>;

export interface MenuItem {
  name: string;
  subs: string[]; // vacío = categoría suelta
}

/** Primero las fijas, en el orden que puso el admin, y el resto de la más a la menos visitada. Sin visitas: al final, por nombre. */
export function sortByVisits(categories: string[], ranking: string[], pins: string[] = []): string[] {
  const pin = (c: string) => (pins.includes(c) ? pins.indexOf(c) : pins.length);
  const pos = new Map(ranking.map((c, i) => [c, i]));
  const at = (c: string) => pos.get(c) ?? ranking.length;
  return [...categories].sort(
    (a, b) => pin(a) - pin(b) || at(a) - at(b) || a.localeCompare(b, 'es'),
  );
}

/** Principales en orden, cada una con sus subcategorías (solo las que tienen productos en la tienda). */
export function buildMenu(categories: string[], parents: Parents, ranking: string[], pins: string[] = []): MenuItem[] {
  const groups = new Map<string, string[]>();
  for (const c of categories) {
    const main = parents.get(c) ?? c;
    if (!groups.has(main)) groups.set(main, []);
    if (main !== c) groups.get(main)!.push(c);
  }
  return sortByVisits([...groups.keys()], ranking, pins).map((name) => ({ name, subs: sortByVisits(groups.get(name)!, ranking) }));
}

/** ¿El producto va en la categoría elegida? Una principal incluye todas sus subcategorías. */
export const inCategory = (category: string, chosen: string, parents: Parents) =>
  category === chosen || parents.get(category) === chosen;

const RANKING_KEY = 'dym-orden-categorias';

/** Espera un tiempo prudente; si no hay respuesta, sigue sin ese dato. */
const orElse = <T,>(p: Promise<T>, fallback: T) =>
  Promise.race([p.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), 4000))]);

/**
 * Categorías de la más a la menos visitada (la base de datos solo entrega el orden, no las cifras).
 * Quien ya vino antes ve el último orden guardado y el nuevo se usa en la próxima carga, para que
 * el menú no se mueva mientras lo está mirando.
 */
async function fetchRanking(): Promise<string[]> {
  let saved: string[] | null = null;
  try {
    const v = JSON.parse(localStorage.getItem(RANKING_KEY) || 'null');
    if (Array.isArray(v)) saved = v;
  } catch {
    /* sin almacenamiento */
  }
  const fresh = (async () => {
    const { data, error } = await supabase.rpc('category_ranking');
    if (error || !Array.isArray(data)) return [];
    try {
      localStorage.setItem(RANKING_KEY, JSON.stringify(data));
    } catch {
      /* sin almacenamiento */
    }
    return data as string[];
  })();
  return saved ?? orElse(fresh, []);
}

export async function fetchParents(): Promise<Parents> {
  const { data, error } = await supabase.from('category_parents').select('category,parent');
  if (error) throw error;
  return new Map(((data ?? []) as { category: string; parent: string }[]).map((r) => [r.category, r.parent]));
}

/** Mientras no se pueda leer la lista del panel, Teléfonos va primero. */
const DEFAULT_PINS = [MAIN_CATEGORY];

/** Categorías fijas al principio del menú, en orden (se editan en la pestaña "Categorías" del panel). */
export async function fetchPins(): Promise<string[]> {
  const { data, error } = await supabase.from('rates').select('categorias_fijas').maybeSingle();
  if (error) throw error;
  return Array.isArray(data?.categorias_fijas) ? (data.categorias_fijas as string[]) : DEFAULT_PINS;
}

export async function savePins(pins: string[]): Promise<void> {
  const { error } = await supabase.from('rates').update({ categorias_fijas: pins }).eq('id', true);
  if (error) throw error;
  cache = null;
}

interface MenuData {
  pins: string[];
  ranking: string[];
  parents: Parents;
}
let cache: Promise<MenuData> | null = null;

/** Se pide una vez por carga de la página. Si algo falla, el menú sale sin agrupar. */
const fetchMenuData = () =>
  (cache ??= Promise.all([fetchRanking(), orElse(fetchParents(), new Map() as Parents), orElse(fetchPins(), DEFAULT_PINS)]).then(([ranking, parents, pins]) => ({ ranking, parents, pins })));

/** Menú de la tienda, con las recargas Zinli como una categoría más. `ready` es falso mientras carga. */
export function useCategoryMenu(list: ProductListItem[] | null): { menu: MenuItem[]; parents: Parents; ready: boolean } {
  const [data, setData] = useState<MenuData | null>(null);
  useEffect(() => {
    let alive = true;
    fetchMenuData().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);
  return useMemo(() => {
    const parents: Parents = data?.parents ?? new Map();
    return { menu: list && data ? buildMenu([...categoriesOf(list), ZINLI.name], parents, data.ranking, data.pins) : [], parents, ready: Boolean(data) };
  }, [list, data]);
}

/** Guarda una principal con sus subcategorías; `previous` es su nombre anterior si se está editando. */
export async function saveGroup(name: string, subs: string[], previous: string | null, current: Parents): Promise<void> {
  if (subs.length) {
    const { error } = await supabase.from('category_parents').upsert(subs.map((category) => ({ category, parent: name })));
    if (error) throw error;
  }
  const removed = previous ? [...current].filter(([c, p]) => p === previous && !subs.includes(c)).map(([c]) => c) : [];
  if (removed.length) {
    const { error } = await supabase.from('category_parents').delete().in('category', removed);
    if (error) throw error;
  }
  cache = null;
}
