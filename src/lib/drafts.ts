// Borradores generados automáticamente (fotos de internet + textos escritos por IA).
// Solo el admin los ve (RLS). Nada llega a la tienda hasta que el admin lo aprueba.

import { supabase } from './supabase';
import { updateProduct } from './admin';
import { MAX_IMAGES, uploadProductImage } from './images';
import { normBrand } from './filters';
import type { Product, Spec } from './types';

export interface Draft {
  code: string;
  brand: string;
  description: string;
  specs: Spec[];
  image_urls: string[];
  sources: string[];
  status: 'pendiente' | 'aprobado' | 'rechazado';
  created_at: string;
}

export async function fetchPendingDrafts(): Promise<Draft[]> {
  const out: Draft[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('product_drafts')
      .select('*')
      .eq('status', 'pendiente')
      .order('code')
      .range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as Draft[]));
    if (!data || data.length < 1000) return out;
  }
}

export async function countPendingDrafts(): Promise<number> {
  const { count } = await supabase.from('product_drafts').select('code', { count: 'exact', head: true }).eq('status', 'pendiente');
  return count ?? 0;
}

export interface ApproveInput {
  brand: string;
  description: string;
  specs: Spec[];
  urls: string[]; // fotos elegidas, en orden
}

/** Descarga las fotos elegidas, las comprime y sube como cualquier foto del panel, y copia los textos al producto. */
export async function approveDraft(p: Product, input: ApproveInput): Promise<Product> {
  const room = Math.max(0, MAX_IMAGES - p.images.length);
  const imgs = [];
  for (const url of input.urls.slice(0, room)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`No se pudo descargar la foto (${res.status})`);
    imgs.push(await uploadProductImage(p.code, await res.blob()));
  }
  const updated = await updateProduct(p.code, {
    images: [...p.images, ...imgs],
    brand: normBrand(input.brand),
    description: input.description.trim(),
    specs: input.specs.filter((s) => s.k.trim() && s.v.trim()),
  });
  await setDraftStatus(p.code, 'aprobado');
  return updated;
}

export async function setDraftStatus(code: string, status: Draft['status']) {
  const { error } = await supabase.from('product_drafts').update({ status, reviewed_at: new Date().toISOString() }).eq('code', code);
  if (error) throw error;
}

/** "Clave: valor" por línea <-> lista de especificaciones. */
export const specsToText = (s: Spec[]) => s.map((x) => `${x.k}: ${x.v}`).join('\n');
export const textToSpecs = (t: string): Spec[] =>
  t
    .split('\n')
    .map((l) => {
      const i = l.indexOf(':');
      return i > 0 ? { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() } : null;
    })
    .filter((x): x is Spec => !!x && !!x.k && !!x.v);
