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

/** Categorías presentes en los productos, en orden alfabético. */
export function categoriesOf(list: ProductListItem[]): string[] {
  return [...new Set(list.map((p) => p.category))].sort((a, b) => a.localeCompare(b, 'es'));
}
