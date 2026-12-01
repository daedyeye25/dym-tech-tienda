import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export interface Rates {
  usdt: number | null; // Precio USDT (Bs por USDT)
  bcv: number | null; // Precio BCV (Bs por USD) para Krece
  tasa_bcv: number | null; // Tasa BCV oficial (se actualiza sola): precio en Bs = tasa × precio transferencia
  tasa_bcv_at?: string | null;
  updated_at?: string;
}

let cache: Promise<Rates> | null = null;

/** Tasas para Krece/Cashea. Se piden una vez por visita. */
export function fetchRates(): Promise<Rates> {
  cache ??= (async () => {
    const { data, error } = await supabase.from('rates').select('usdt,bcv,tasa_bcv,tasa_bcv_at,updated_at').maybeSingle();
    if (error) throw error;
    return { usdt: data?.usdt != null ? Number(data.usdt) : null, bcv: data?.bcv != null ? Number(data.bcv) : null, tasa_bcv: data?.tasa_bcv != null ? Number(data.tasa_bcv) : null, tasa_bcv_at: data?.tasa_bcv_at, updated_at: data?.updated_at };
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
