import { useEffect, useMemo, useState } from 'react';
import { fetchCatalog } from './products';
import { supabase } from './supabase';
import type { ProductListItem } from './types';

export function useCatalog() {
  const [data, setData] = useState<ProductListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetchCatalog()
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setError(e.message || 'No se pudo cargar el catálogo'));
    return () => {
      alive = false;
    };
  }, []);
  return { data, error, loading: !data && !error };
}

/** Categoría principal de la tienda (pedido de Daniel): va primero en el menú y en la portada. */
export const MAIN_CATEGORY = 'Teléfonos';
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const isMainCategory = (c: string) => fold(c) === fold(MAIN_CATEGORY);

/** Categorías presentes en los productos: la principal primero y el resto en orden alfabético. */
export function categoriesOf(list: ProductListItem[]): string[] {
  return [...new Set(list.map((p) => p.category))].sort(
    (a, b) => Number(isMainCategory(b)) - Number(isMainCategory(a)) || a.localeCompare(b, 'es'),
  );
}

/** Teléfonos siempre primero (decidido por Daniel) y el resto de la más a la menos visitada. Las que no tienen visitas quedan al final, en su orden original. */
export function sortByVisits(categories: string[], ranking: string[]): string[] {
  const pos = new Map(ranking.map((c, i) => [c, i]));
  const at = (c: string) => pos.get(c) ?? ranking.length;
  return [...categories].sort((a, b) => Number(isMainCategory(b)) - Number(isMainCategory(a)) || at(a) - at(b));
}

const RANKING_KEY = 'dym-orden-categorias';
let ranking: Promise<string[]> | null = null;

/**
 * Categorías de la más a la menos visitada (la base de datos solo entrega el orden, no las cifras).
 * Se pide una vez por carga de la página. Quien ya vino antes ve el último orden guardado y el nuevo
 * se usa en la próxima carga, para que el menú no se mueva mientras lo está mirando.
 */
function fetchRanking(): Promise<string[]> {
  ranking ??= (async () => {
    let saved: string[] | null = null;
    try {
      const v = JSON.parse(localStorage.getItem(RANKING_KEY) || 'null');
      if (Array.isArray(v)) saved = v;
    } catch {
      /* sin almacenamiento */
    }
    const fresh = Promise.resolve(supabase.rpc('category_ranking')).then(
      ({ data, error }) => {
        if (error || !Array.isArray(data)) return [];
        try {
          localStorage.setItem(RANKING_KEY, JSON.stringify(data));
        } catch {
          /* sin almacenamiento */
        }
        return data as string[];
      },
      () => [],
    );
    // Si la consulta tarda, el menú sale en el orden de siempre.
    return saved ?? Promise.race([fresh, new Promise<string[]>((r) => setTimeout(() => r([]), 3000))]);
  })();
  return ranking;
}

/** Categorías del menú: Teléfonos y luego de la más a la menos visitada. Vacío mientras carga. */
export function useMenuCategories(list: ProductListItem[] | null): string[] {
  const [order, setOrder] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetchRanking().then((r) => alive && setOrder(r));
    return () => {
      alive = false;
    };
  }, []);
  return useMemo(() => (list && order ? sortByVisits(categoriesOf(list), order) : []), [list, order]);
}
