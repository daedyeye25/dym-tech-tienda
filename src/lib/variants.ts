// Variantes: productos casi iguales agrupados bajo un mismo variant_group.

interface Groupable {
  code: string;
  variant_group?: string | null;
}

const words = (name: string) => name.trim().split(/\s+/).filter(Boolean);

/** Deja un solo producto por grupo, el primero de la lista (la lista ya viene ordenada: disponibles primero). */
export function onePerGroup<T extends Groupable>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((p) => {
    if (!p.variant_group) return true;
    if (seen.has(p.variant_group)) return false;
    seen.add(p.variant_group);
    return true;
  });
}

/** Cuántos productos hay en cada grupo. */
export function groupSizes(list: Groupable[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of list) if (p.variant_group) m.set(p.variant_group, (m.get(p.variant_group) ?? 0) + 1);
  return m;
}

/** Etiqueta sugerida: las palabras del nombre que no comparten todos ("MEMORIA SD 16GB MICRODRIVE" -> "16GB"). */
export function suggestLabels(names: string[]): string[] {
  const lists = names.map(words);
  const common = (w: string) => lists.every((l) => l.some((x) => x.toLowerCase() === w.toLowerCase()));
  return lists.map((l, i) => l.filter((w) => !common(w)).join(' ') || names[i]);
}

/** Orden natural de las etiquetas: 16GB, 32GB, 64GB, 128GB. */
export const byLabel = (a: { variant_label: string; name: string }, b: { variant_label: string; name: string }) =>
  (a.variant_label || a.name).localeCompare(b.variant_label || b.name, 'es', { numeric: true, sensitivity: 'base' });

interface Candidate {
  code: string;
  name: string;
  category: string;
  variant_group?: string | null;
}

/**
 * Busca productos sueltos de la misma categoría cuyos nombres son iguales salvo una palabra
 * ("MEMORIA SD 16GB MICRODRIVE" / "MEMORIA SD 64GB MICRODRIVE"). Los grupos más grandes van primero
 * y cada producto aparece en un solo grupo.
 */
export function findCandidates<T extends Candidate>(products: T[]): T[][] {
  const buckets = new Map<string, T[]>();
  for (const p of products) {
    if (p.variant_group) continue;
    const w = words(p.name.toUpperCase());
    if (w.length < 2) continue;
    for (let i = 0; i < w.length; i++) {
      const key = `${p.category}|${w.length}|${i}|${[...w.slice(0, i), ...w.slice(i + 1)].join(' ')}`;
      const b = buckets.get(key);
      if (b) b.push(p);
      else buckets.set(key, [p]);
    }
  }
  const groups = [...buckets.values()]
    .filter((g) => g.length >= 2 && new Set(g.map((p) => p.name.toUpperCase())).size === g.length)
    .sort((a, b) => b.length - a.length);
  const used = new Set<string>();
  const out: T[][] = [];
  for (const g of groups) {
    const free = g.filter((p) => !used.has(p.code));
    if (free.length < 2) continue;
    free.forEach((p) => used.add(p.code));
    out.push(free);
  }
  return out;
}

/** Nombre sugerido para el grupo: las palabras que comparten todos, en el orden del primero. */
export function suggestGroupName(names: string[]): string {
  const lists = names.map(words);
  if (!lists.length) return '';
  const common = lists[0].filter((w) => lists.every((l) => l.some((x) => x.toLowerCase() === w.toLowerCase())));
  return common.join(' ') || names[0];
}
