import SwipeRow from './SwipeRow';
import { useMemo } from 'react';
import ProductCard from './ProductCard';
import { useRecentCodes } from '../lib/recent';
import { useCatalog } from '../lib/useCatalog';
import { groupSizes } from '../lib/variants';

/** Fila con los últimos productos que vio el cliente (sin el que está viendo ahora). */
export default function RecentlyViewed({ exclude }: { exclude?: string }) {
  const codes = useRecentCodes();
  const { data } = useCatalog();
  const { items, sizes } = useMemo(() => {
    const list = data ?? [];
    const byCode = new Map(list.map((p) => [p.code, p]));
    const seenGroups = new Set<string>();
    const items = codes
      .filter((c) => c !== exclude)
      .map((c) => byCode.get(c))
      .filter((p): p is NonNullable<typeof p> => {
        if (!p) return false;
        if (p.variant_group) {
          if (seenGroups.has(p.variant_group)) return false;
          seenGroups.add(p.variant_group);
        }
        return true;
      })
      .slice(0, 8);
    return { items, sizes: groupSizes(list) };
  }, [codes, data, exclude]);

  if (items.length === 0) return null;
  return (
    <section className="seccion" aria-labelledby="t-vistos">
      <div className="seccion-titulo">
        <h2 id="t-vistos">Vistos recientemente</h2>
      </div>
      <SwipeRow>{items.map((p) => <ProductCard key={p.code} p={p} variants={sizes.get(p.variant_group ?? '') ?? 1} />)}</SwipeRow>
    </section>
  );
}
