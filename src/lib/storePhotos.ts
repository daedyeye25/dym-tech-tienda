import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { ProductImage } from './types';
import { deleteProductImage } from './images';

export interface StorePhoto {
  id: string;
  position: number;
  active: boolean;
  caption: string;
  image: ProductImage;
}

export const STORE_PHOTO_FOLDER = 'tienda-fotos';

let cache: Promise<StorePhoto[]> | null = null;

function fetchActive(): Promise<StorePhoto[]> {
  cache ??= (async () => {
    const { data, error } = await supabase.from('store_photos').select('*').eq('active', true).order('position').order('created_at');
    if (error) throw error;
    return (data ?? []) as StorePhoto[];
  })().catch((e) => {
    cache = null;
    throw e;
  });
  return cache;
}

export function useStorePhotos(): StorePhoto[] {
  const [p, setP] = useState<StorePhoto[]>([]);
  useEffect(() => {
    let alive = true;
    fetchActive().then((v) => alive && setP(v)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return p;
}

// --- Admin ---

export async function fetchAllStorePhotos(): Promise<StorePhoto[]> {
  const { data, error } = await supabase.from('store_photos').select('*').order('position').order('created_at');
  if (error) throw error;
  return (data ?? []) as StorePhoto[];
}

export async function addStorePhoto(image: ProductImage, position: number): Promise<StorePhoto> {
  const { data, error } = await supabase.from('store_photos').insert({ image, position, caption: '', active: true }).select('*').single();
  if (error) throw error;
  cache = null;
  return data as StorePhoto;
}

export async function updateStorePhoto(id: string, patch: Partial<Pick<StorePhoto, 'caption' | 'active'>>): Promise<void> {
  const { error } = await supabase.from('store_photos').update(patch).eq('id', id);
  if (error) throw error;
  cache = null;
}

export async function setStorePhotoOrder(ids: string[]): Promise<void> {
  for (let i = 0; i < ids.length; i++) {
    const { error } = await supabase.from('store_photos').update({ position: i + 1 }).eq('id', ids[i]);
    if (error) throw error;
  }
  cache = null;
}

export async function deleteStorePhoto(p: StorePhoto): Promise<void> {
  const { error } = await supabase.from('store_photos').delete().eq('id', p.id);
  if (error) throw error;
  if (p.image.thumb.startsWith(`${STORE_PHOTO_FOLDER}/`)) await deleteProductImage(p.image).catch(() => undefined);
  cache = null;
}
