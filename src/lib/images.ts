// Único módulo que sabe dónde viven las imágenes. Si algún día se mudan a
// Cloudflare R2 (plan B), solo hay que cambiar este archivo.

import { supabase } from './supabase';
import type { ProductImage } from './types';

const BUCKET = 'productos';
export const MAX_IMAGES = 4;
export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB del plan gratuito

const THUMB = { size: 400, maxBytes: 30 * 1024 };
const LARGE = { size: 1000, maxBytes: 120 * 1024 };

/** URL pública de una imagen. */
export function imageUrl(path: string): string {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Fotos que viven en el sitio (public/tienda/…) o en el almacenamiento. */
export const siteOrStorageUrl = (path: string) => (path.startsWith('tienda/') ? `${import.meta.env.BASE_URL}${path}` : imageUrl(path));

export const thumbUrl = (img: ProductImage) => imageUrl(img.thumb);
export const largeUrl = (img: ProductImage) => imageUrl(img.large);

// ---------------------------------------------------------------------
// Compresión en el navegador
// ---------------------------------------------------------------------
async function loadBitmap(file: Blob): Promise<ImageBitmap> {
  return createImageBitmap(file);
}

function toWebp(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('El navegador no pudo generar WebP'))), 'image/webp', quality),
  );
}

/** Redimensiona (lado mayor = size) y baja la calidad hasta quedar bajo maxBytes. */
async function renderWebp(bmp: ImageBitmap, size: number, maxBytes: number): Promise<Blob> {
  let scale = Math.min(1, size / Math.max(bmp.width, bmp.height));
  for (let attempt = 0; attempt < 4; attempt++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff'; // fondo blanco para PNG transparentes
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    for (const q of [0.82, 0.72, 0.62, 0.5, 0.4]) {
      const blob = await toWebp(canvas, q);
      if (blob.size <= maxBytes) return blob;
    }
    scale *= 0.85; // ni con calidad baja cabe: reducimos un poco más
  }
  throw new Error('No se pudo comprimir la imagen al tamaño máximo');
}

export interface CompressedImage {
  thumb: Blob;
  large: Blob;
}

export async function compressImage(file: Blob): Promise<CompressedImage> {
  const bmp = await loadBitmap(file);
  try {
    const [thumb, large] = await Promise.all([
      renderWebp(bmp, THUMB.size, THUMB.maxBytes),
      renderWebp(bmp, LARGE.size, LARGE.maxBytes),
    ]);
    return { thumb, large };
  } finally {
    bmp.close();
  }
}

/** Banners de la portada: imagen ancha para computador (1920 px) o para celular (800 px). */
export const BANNER_SIZES = {
  desktop: { width: 1920, height: 450, label: "1920 × 450 px" },
  mobile: { width: 800, height: 500, label: '800 × 500 px' },
} as const;

export async function compressBanner(file: Blob, kind: 'desktop' | 'mobile'): Promise<CompressedImage> {
  const bmp = await loadBitmap(file);
  try {
    const big = kind === 'desktop' ? { size: BANNER_SIZES.desktop.width, maxBytes: 300 * 1024 } : { size: BANNER_SIZES.mobile.width, maxBytes: 130 * 1024 };
    const [thumb, large] = await Promise.all([renderWebp(bmp, THUMB.size, THUMB.maxBytes), renderWebp(bmp, big.size, big.maxBytes)]);
    return { thumb, large };
  } finally {
    bmp.close();
  }
}

// ---------------------------------------------------------------------
// Subida y borrado (solo admin; lo exige RLS)
// ---------------------------------------------------------------------
const CACHE_SECONDS = String(60 * 60 * 24 * 365); // 1 año: cada imagen tiene ruta única

function safeCode(code: string) {
  return code.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function uploadProductImage(code: string, file: Blob): Promise<ProductImage> {
  return uploadCompressed(code, await compressImage(file));
}

/** Sube una imagen ya comprimida. Cada producto recibe su propia copia, así borrar la foto de uno no afecta a los demás. */
export async function uploadCompressed(code: string, { thumb, large }: CompressedImage): Promise<ProductImage> {
  const id = crypto.randomUUID().slice(0, 8);
  const base = `${safeCode(code)}/${id}`;
  const paths = { thumb: `${base}-thumb.webp`, large: `${base}-large.webp` };
  const store = supabase.storage.from(BUCKET);
  const opts = { contentType: 'image/webp', cacheControl: CACHE_SECONDS, upsert: false };
  const r1 = await store.upload(paths.thumb, thumb, opts);
  if (r1.error) throw r1.error;
  const r2 = await store.upload(paths.large, large, opts);
  if (r2.error) {
    await store.remove([paths.thumb]);
    throw r2.error;
  }
  return { id, ...paths, bytes: thumb.size + large.size };
}

export async function deleteProductImage(img: ProductImage): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([img.thumb, img.large]);
  if (error) throw error;
}

/** Copia las fotos de un producto a otro (cada uno queda con sus propios archivos). */
export async function copyImages(code: string, imgs: ProductImage[]): Promise<ProductImage[]> {
  const store = supabase.storage.from(BUCKET);
  const out: ProductImage[] = [];
  for (const img of imgs) {
    const id = crypto.randomUUID().slice(0, 8);
    const base = `${safeCode(code)}/${id}`;
    const paths = { thumb: `${base}-thumb.webp`, large: `${base}-large.webp` };
    const r1 = await store.copy(img.thumb, paths.thumb);
    if (r1.error) throw r1.error;
    const r2 = await store.copy(img.large, paths.large);
    if (r2.error) {
      await store.remove([paths.thumb]);
      throw r2.error;
    }
    out.push({ id, ...paths, bytes: img.bytes });
  }
  return out;
}
