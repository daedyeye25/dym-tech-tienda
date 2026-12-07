import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { ProductImage } from './types';
import { deleteProductImage } from './images';

export type BannerTheme = 'marino' | 'naranja' | 'claro';
export type BannerMode = 'texto' | 'imagen';

export interface Banner {
  id: string;
  position: number;
  active: boolean;
  title: string;
  subtitle: string;
  button_text: string;
  link: string;
  image: ProductImage | null;
  image_mobile: ProductImage | null;
  mode: BannerMode;
  theme: BannerTheme;
}

export const BANNER_FOLDER = 'banners';
export const THEMES: [BannerTheme, string][] = [['marino', 'Azul marino'], ['naranja', 'Naranja'], ['claro', 'Claro']];

/** Un enlace válido: una ruta de la tienda (/catalogo?cat=…, /producto/…) o una dirección https. */
export const validLink = (l: string) => l === '' || l.startsWith('/') || l.startsWith('https://');

/** Pega una dirección completa de la tienda (…/#/catalogo?cat=X) y queda solo la ruta (/catalogo?cat=X). */
export function normalizeLink(l: string): string {
  const t = l.trim();
  const i = t.indexOf('#/');
  if (i >= 0 && /dym-tech-tienda|localhost/.test(t.slice(0, i))) return t.slice(i + 1);
  return t;
}

let cache: Promise<Banner[]> | null = null;

/** Banners activos para la portada (una vez por visita). */
export function fetchActiveBanners(): Promise<Banner[]> {
  cache ??= (async () => {
    const { data, error } = await supabase.from('banners').select('*').eq('active', true).order('position').order('created_at');
    if (error) throw error;
    return (data ?? []) as Banner[];
  })().catch((e) => {
    cache = null;
    throw e;
  });
  return cache;
}

export function useBanners(): Banner[] | null {
  const [b, setB] = useState<Banner[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetchActiveBanners().then((v) => alive && setB(v)).catch(() => alive && setB([]));
    return () => {
      alive = false;
    };
  }, []);
  return b;
}

// --- Admin ---

export async function fetchAllBanners(): Promise<Banner[]> {
  const { data, error } = await supabase.from('banners').select('*').order('position').order('created_at');
  if (error) throw error;
  return (data ?? []) as Banner[];
}

type BannerInput = Omit<Banner, 'id'>;

export async function saveBanner(id: string | null, b: BannerInput): Promise<Banner> {
  const q = id ? supabase.from('banners').update(b).eq('id', id) : supabase.from('banners').insert(b);
  const { data, error } = await q.select('*').single();
  if (error) throw error;
  cache = null;
  return data as Banner;
}

export async function setBannerOrder(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i++) {
    const { error } = await supabase.from('banners').update({ position: i + 1 }).eq('id', ids[i]);
    if (error) throw error;
  }
  cache = null;
}

/** Borra una imagen solo si es propia del banner (no la foto de un producto). */
export async function deleteBannerImage(img: ProductImage | null) {
  if (img && img.thumb.startsWith(`${BANNER_FOLDER}/`)) await deleteProductImage(img).catch(() => undefined);
}

export async function deleteBanner(b: Banner): Promise<void> {
  const { error } = await supabase.from('banners').delete().eq('id', b.id);
  if (error) throw error;
  await deleteBannerImage(b.image);
  await deleteBannerImage(b.image_mobile);
  cache = null;
}
