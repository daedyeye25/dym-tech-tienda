// Búsqueda del catálogo: nombre, código, marca y categoría, sin acentos,
// tolerante a plurales y con sinónimos comunes en Venezuela.

import { fold } from './format';

// Cada grupo son palabras que el cliente usa para lo mismo.
const SYNONYM_GROUPS: string[][] = [
  ['telefono', 'celular', 'smartphone', 'movil'],
  ['audifono', 'auricular', 'headphone', 'headset', 'earbud', 'cascos'],
  ['corneta', 'parlante', 'bocina', 'altavoz', 'speaker'],
  ['forro', 'funda', 'estuche'],
  ['vidrio', 'mica', 'protector', 'templado'],
  ['cargador', 'adaptador de corriente'],
  ['cable', 'cordon'],
  ['pendrive', 'memoria usb', 'pen drive'],
  ['reloj', 'smartwatch'],
  ['computacion', 'computadora', 'laptop'],
];

/** Quita plurales simples: telefonos -> telefono, cargadores -> cargador. */
function stem(w: string): string {
  if (w.length > 5 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('s')) return w.slice(0, -1);
  return w;
}

const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  const forms = group.map((g) => stem(fold(g)));
  for (const f of forms) SYNONYMS.set(f, forms);
}

/** Convierte la búsqueda en grupos de alternativas: cada palabra debe coincidir con alguna de las suyas. */
export function parseQuery(q: string): string[][] {
  return fold(q)
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const s = stem(w);
      return SYNONYMS.get(s) ?? [s];
    });
}

export interface Searchable {
  name: string;
  code: string;
  brand?: string | null;
  category: string;
  variant_name?: string | null;
}

export function searchText(p: Searchable): string {
  return fold(`${p.name} ${p.code} ${p.brand ?? ''} ${p.category} ${p.variant_name ?? ''}`);
}

export function matches(p: Searchable, query: string[][]): boolean {
  if (!query.length) return true;
  const hay = searchText(p);
  return query.every((alts) => alts.some((a) => hay.includes(a)));
}

/** Relevancia: pesa más que la palabra coincida con la categoría o con el inicio del nombre. */
export function relevance(p: Searchable, query: string[][]): number {
  const cat = fold(p.category);
  const name = fold(p.name);
  let score = 0;
  for (const alts of query) {
    if (alts.some((a) => cat.includes(a))) score += 2;
    if (alts.some((a) => name.startsWith(a))) score += 1;
  }
  return score;
}
