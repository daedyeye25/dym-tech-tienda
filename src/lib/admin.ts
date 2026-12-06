// Operaciones del panel. Todas pasan por RLS: sin sesión de admin, fallan.

import { supabase } from './supabase';
import type { ExistingProduct, InventoryRow } from './excel';
import type { Product } from './types';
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

/** Todos los productos, incluidos los ocultos y sin imagen. */
export const fetchAllProducts = () => fetchAllPages<Product>('*');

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
export async function applyInventory(rows: InventoryRow[], fileName: string, problems: number): Promise<ApplyResult> {
  // Lista blanca explícita: aunque el objeto trajera algo más, solo viajan estas columnas.
  const payload = rows.map(({ code, name, category, stock, price_max, price_offer }) => ({ code, name, category, stock, price_max, price_offer }));
  const { data, error } = await supabase.rpc('apply_inventory', { p_rows: payload, p_file_name: fileName, p_problems: problems });
  if (error) throw error;
  clearCatalogCache();
  return data as ApplyResult;
}

export type ProductPatch = Partial<Pick<Product, 'description' | 'brand' | 'specs' | 'images' | 'featured' | 'visible' | 'name_review' | 'previous_name' | 'krece' | 'cashea' | 'variant_group' | 'variant_label'>>;

export async function updateProduct(code: string, patch: ProductPatch): Promise<Product> {
  const { data, error } = await supabase.from('products').update(patch).eq('code', code).select('*').single();
  if (error) throw error;
  clearCatalogCache();
  return data as Product;
}

/** Activa o desactiva Krece/Cashea en muchos productos a la vez (en tandas para no alargar la URL). */
export async function setFinancingBulk(codes: string[], patch: Partial<Pick<Product, 'krece' | 'cashea'>>): Promise<void> {
  for (let i = 0; i < codes.length; i += 150) {
    const { error } = await supabase.from('products').update(patch).in('code', codes.slice(i, i + 150));
    if (error) throw error;
  }
  clearCatalogCache();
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
export async function saveVariantGroup(group: string, members: { code: string; label: string }[], removed: string[]): Promise<void> {
  for (const m of members) {
    const { error } = await supabase.from('products').update({ variant_group: group, variant_label: m.label.trim() }).eq('code', m.code);
    if (error) throw error;
  }
  if (removed.length) {
    const { error } = await supabase.from('products').update({ variant_group: null, variant_label: '' }).in('code', removed);
    if (error) throw error;
  }
  clearCatalogCache();
}
