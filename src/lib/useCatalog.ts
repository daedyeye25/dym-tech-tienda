import { useEffect, useState } from 'react';
import { fetchCatalog } from './products';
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

/** Categoría principal de la tienda (pedido de Daniel): va primero en la portada (el menú usa las fijas del panel). */
export const MAIN_CATEGORY = 'Teléfonos';
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const isMainCategory = (c: string) => fold(c) === fold(MAIN_CATEGORY);

/** Categorías presentes en los productos: la principal primero y el resto en orden alfabético. */
export function categoriesOf(list: ProductListItem[]): string[] {
  return [...new Set(list.map((p) => p.category))].sort(
    (a, b) => Number(isMainCategory(b)) - Number(isMainCategory(a)) || a.localeCompare(b, 'es'),
  );
}
