// Operaciones del panel. Todas pasan por RLS: sin sesión de admin, fallan.

import { supabase } from './supabase';
import type { CostRow, ExistingProduct, InventoryRow } from './excel';
import type { Product, ProductImage } from './types';
import { clearCatalogCache } from './products';

const PAGE = 1000;

async function fetchAllPages<T>(columns: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('products').select(columns).order('code').range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...((data ?? []) as unknown as T[]));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Códigos sin usar: en el Excel se llaman exactamente "LIBRE" y el panel no los muestra (pedido de Daniel). */
export const isFreeSlot = (p: { name: string }) => p.name.trim() === 'LIBRE';

/** Todos los productos, incluidos los ocultos y sin imagen (menos los códigos "LIBRE"). */
export const fetchAllProducts = async () => (await fetchAllPages<Product>('*')).filter((p) => !isFreeSlot(p));

export const fetchForPreview = () =>
  fetchAllPages<ExistingProduct>('code,name,category,stock,price_max,price_offer,in_last_upload,images');

export interface ApplyResult {
  total: number;
  created: number;
  updated: number;
  zeroed: number;
  renamed?: number;
}

/** Aplica la carga en una sola transacción (función apply_inventory en Postgres). */
export async function applyInventory(rows: InventoryRow[], fileName: string, problems: number, costs: CostRow[] = []): Promise<ApplyResult> {
  // Lista blanca explícita: aunque el objeto trajera algo más, solo viajan estas columnas.
  // cost va solo a la tabla privada product_costs (lo hace apply_inventory), nunca a products.
  const costOf = new Map(costs.map((c) => [c.code, c.cost]));
  const payload = rows.map(({ code, name, category, stock, price_max, price_offer }) => ({ code, name, category, stock, price_max, price_offer, cost: costOf.get(code) ?? null }));
  const { data, error } = await supabase.rpc('apply_inventory', { p_rows: payload, p_file_name: fileName, p_problems: problems });
  if (error) throw error;
  clearCatalogCache();
  return data as ApplyResult;
}

export type ProductPatch = Partial<Pick<Product, 'description' | 'brand' | 'specs' | 'images' | 'featured' | 'visible' | 'name_review' | 'previous_name' | 'krece' | 'cashea' | 'variant_group' | 'variant_label' | 'variant_name' | 'variant_image'>>;

export async function updateProduct(code: string, patch: ProductPatch): Promise<Product> {
  const { data, error } = await supabase.from('products').update(patch).eq('code', code).select('*').single();
  if (error) throw error;
  clearCatalogCache();
  return data as Product;
}

/** Pone la misma marca a varios códigos (vacía = "Otras marcas"). Devuelve los códigos actualizados. */
export async function setBrandBulk(codes: string[], brand: string): Promise<string[]> {
  const done: string[] = [];
  for (let i = 0; i < codes.length; i += 200) {
    const { data, error } = await supabase.from('products').update({ brand }).in('code', codes.slice(i, i + 200)).select('code');
    if (error) throw error;
    done.push(...(data ?? []).map((r: { code: string }) => r.code));
  }
  clearCatalogCache();
  return done;
}

export async function fetchProductAdmin(code: string): Promise<Product | null> {
  const { data, error } = await supabase.from('products').select('*').eq('code', code).maybeSingle();
  if (error) throw error;
  return data as Product | null;
}

export interface UploadLog {
  id: number;
  created_at: string;
  file_name: string;
  total_rows: number;
  created: number;
  updated: number;
  zeroed: number;
  problems: number;
}

export async function fetchUploadLog(): Promise<UploadLog[]> {
  const { data, error } = await supabase.from('upload_log').select('*').order('created_at', { ascending: false }).limit(60);
  if (error) throw error;
  return data as UploadLog[];
}

export async function getSettings(): Promise<{ new_products_visible: boolean }> {
  const { data, error } = await supabase.from('settings').select('new_products_visible').single();
  if (error) throw error;
  return data;
}

export async function setNewProductsVisible(v: boolean) {
  const { error } = await supabase.from('settings').update({ new_products_visible: v }).eq('id', true);
  if (error) throw error;
}

/** Espacio aproximado usado en Storage, sumando lo registrado en cada producto. */
export function storageUsed(products: Pick<Product, 'images'>[]): number {
  return products.reduce((t, p) => t + (p.images ?? []).reduce((s, i) => s + (i.bytes || 0), 0), 0);
}

/** Guarda un grupo de variantes: cada código recibe el grupo y su etiqueta; los que salen del grupo quedan sueltos. */
export async function saveVariantGroup(group: string, name: string, members: { code: string; label: string }[], removed: string[], image: ProductImage | null): Promise<void> {
  for (const m of members) {
    const { error } = await supabase.from('products').update({ variant_group: group, variant_label: m.label.trim(), variant_name: name.trim(), variant_image: image }).eq('code', m.code);
    if (error) throw error;
  }
  if (removed.length) {
    const { error } = await supabase.from('products').update({ variant_group: null, variant_label: '', variant_name: '', variant_image: null }).in('code', removed);
    if (error) throw error;
  }
  clearCatalogCache();
}

/** Costos (confidencial): tabla privada product_costs, solo el admin la puede leer (RLS). */
export async function fetchCosts(): Promise<Map<string, { cost: number; updated_at: string }>> {
  const out = new Map<string, { cost: number; updated_at: string }>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('product_costs').select('code,cost,updated_at').order('code').range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of (data ?? []) as { code: string; cost: number; updated_at: string }[]) out.set(r.code, { cost: Number(r.cost), updated_at: r.updated_at });
    if (!data || data.length < PAGE) break;
  }
  return out;
}
