// Lectura pública de productos. Con ~1.200 productos conviene traer el
// catálogo completo una vez (≈ 40 KB comprimido) y filtrar en el teléfono:
// la búsqueda es instantánea y se gasta menos egress que paginando en el servidor.

import { supabase } from './supabase';
import { LIST_COLUMNS, type Product, type ProductListItem } from './types';

const CACHE_KEY = 'dym-catalogo-v1';
const CACHE_MS = 5 * 60 * 1000;
const PAGE = 1000; // límite por consulta de Supabase

let memory: { at: number; data: ProductListItem[] } | null = null;
let inflight: Promise<ProductListItem[]> | null = null;

function readCache(): ProductListItem[] | null {
  if (memory && Date.now() - memory.at < CACHE_MS) return memory.data;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; data: ProductListItem[] };
    if (Date.now() - parsed.at > CACHE_MS) return null;
    memory = parsed;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeCache(data: ProductListItem[]) {
  memory = { at: Date.now(), data };
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(memory));
  } catch {
    /* sin espacio o modo privado: seguimos solo en memoria */
  }
}

export function clearCatalogCache() {
  memory = null;
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    /* nada */
  }
}

/** Todos los productos visibles y con imagen (los mismos que permite RLS al público). */
export async function fetchCatalog(): Promise<ProductListItem[]> {
  const cached = readCache();
  if (cached) return cached;
  if (inflight) return inflight;
  inflight = (async () => {
    const all: ProductListItem[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await supabase
        .from('products')
        .select(LIST_COLUMNS)
        .eq('visible', true)
        .order('code')
        .range(from, from + PAGE - 1);
      if (error) throw error;
      all.push(...((data ?? []) as unknown as ProductListItem[]));
      if (!data || data.length < PAGE) break;
    }
    // RLS ya oculta al público los productos sin imagen; este filtro es para
    // que el admin, con sesión abierta, vea la tienda igual que un cliente.
    const publicOnly = all.filter((p) => p.images?.length > 0);
    writeCache(publicOnly);
    return publicOnly;
  })();
  try {
    return await inflight;
  } finally {
    inflight = null;
  }
}

export async function fetchProduct(code: string): Promise<Product | null> {
  const { data, error } = await supabase.from('products').select('*').eq('code', code).eq('visible', true).maybeSingle();
  if (error) throw error;
  const p = data as Product | null;
  return p && p.images?.length > 0 ? p : null;
}

/** Stock y precios actuales de los productos del carrito (siempre sin caché). */
export async function fetchLive(codes: string[]) {
  if (!codes.length) return [];
  const { data, error } = await supabase
    .from('products')
    .select('code,name,stock,price_max,price_offer,visible')
    .in('code', codes);
  if (error) throw error;
  return (data ?? []) as Pick<Product, 'code' | 'name' | 'stock' | 'price_max' | 'price_offer' | 'visible'>[];
}

/** Variantes publicadas de un grupo (RLS ya deja fuera las ocultas o sin fotos). */
export async function fetchVariants(group: string) {
  const { data, error } = await supabase
    .from('products')
    .select('code,name,variant_label,stock,images')
    .eq('variant_group', group)
    .eq('visible', true);
  if (error) throw error;
  return ((data ?? []) as Pick<Product, 'code' | 'name' | 'variant_label' | 'stock' | 'images'>[]).filter((p) => p.images?.length > 0);
}
