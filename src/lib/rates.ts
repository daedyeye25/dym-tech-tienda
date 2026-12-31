import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export interface Rates {
  usdt: number | null; // Precio USDT (Bs por USDT)
  bcv: number | null; // Precio BCV (Bs por USD) para Krece
  tasa_bcv: number | null; // Tasa BCV oficial (se actualiza sola): precio en Bs = tasa × precio transferencia
  tasa_bcv_at?: string | null;
  usdt_prom: number | null; // USDT de alcambio.app, el más alto entre compra y venta (se actualiza solo): total en Bs de las recargas Zinli
  usdt_prom_at?: string | null;
  krece_on: boolean; // interruptor general de Krece en la tienda
  cashea_on: boolean; // interruptor general de Cashea
  avisos: string[]; // mensajes que rotan en la barra superior
  avisos_segundos: number; // segundos que se ve cada mensaje
  updated_at?: string;
}

let cache: Promise<Rates> | null = null;

/** Tasas para Krece/Cashea. Se piden una vez por visita. */
export function fetchRates(): Promise<Rates> {
  cache ??= (async () => {
    const { data, error } = await supabase.from('rates').select('usdt,bcv,tasa_bcv,tasa_bcv_at,usdt_prom,usdt_prom_at,krece_on,cashea_on,avisos,avisos_segundos,updated_at').maybeSingle();
    if (error) throw error;
    return { usdt: data?.usdt != null ? Number(data.usdt) : null, bcv: data?.bcv != null ? Number(data.bcv) : null, tasa_bcv: data?.tasa_bcv != null ? Number(data.tasa_bcv) : null, tasa_bcv_at: data?.tasa_bcv_at, usdt_prom: data?.usdt_prom != null ? Number(data.usdt_prom) : null, usdt_prom_at: data?.usdt_prom_at, krece_on: data?.krece_on !== false, cashea_on: data?.cashea_on !== false, avisos: Array.isArray(data?.avisos) ? data.avisos.filter((a: unknown) => typeof a === 'string' && a.trim()) : [], avisos_segundos: Number(data?.avisos_segundos) || 4, updated_at: data?.updated_at };
  })().catch((e) => {
    cache = null;
    throw e;
  });
  return cache;
}

export function clearRatesCache() {
  cache = null;
}

export async function saveRates(usdt: number, bcv: number): Promise<void> {
  const { error } = await supabase.from('rates').update({ usdt, bcv }).eq('id', true);
  if (error) throw error;
  clearRatesCache();
}

/** Tasas para componentes (null mientras cargan o si fallan). */
export function useRates(): Rates | null {
  const [r, setR] = useState<Rates | null>(null);
  useEffect(() => {
    let alive = true;
    fetchRates().then((v) => alive && setR(v)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return r;
}

/** Activa o desactiva Krece o Cashea en toda la tienda (lo marcado en cada producto se conserva). */
export async function setFinancingEnabled(patch: Partial<Pick<Rates, 'krece_on' | 'cashea_on'>>): Promise<void> {
  const { error } = await supabase.from('rates').update(patch).eq('id', true);
  if (error) throw error;
  clearRatesCache();
}

/** Krece/Cashea que realmente se muestran: marcados en el producto y encendidos en la tienda. */
export function activeFinancing(p: { krece: boolean; cashea: boolean }, r: Pick<Rates, 'krece_on' | 'cashea_on'> | null) {
  return { krece: !!r && p.krece && r.krece_on, cashea: !!r && p.cashea && r.cashea_on };
}

/** Guarda los mensajes de la barra superior (vacíos se descartan). */
export async function saveAvisos(avisos: string[], segundos: number): Promise<void> {
  const clean = avisos.map((a) => a.trim()).filter(Boolean);
  const { error } = await supabase.from('rates').update({ avisos: clean, avisos_segundos: Math.round(segundos) }).eq('id', true);
  if (error) throw error;
  clearRatesCache();
}
