import { supabase } from './supabase';

export interface Rates {
  usdt: number | null; // Precio USDT (Bs por USDT)
  bcv: number | null; // Precio BCV (Bs por USD)
  updated_at?: string;
}

let cache: Promise<Rates> | null = null;

/** Tasas para Krece/Cashea. Se piden una vez por visita. */
export function fetchRates(): Promise<Rates> {
  cache ??= (async () => {
    const { data, error } = await supabase.from('rates').select('usdt,bcv,updated_at').maybeSingle();
    if (error) throw error;
    return { usdt: data?.usdt != null ? Number(data.usdt) : null, bcv: data?.bcv != null ? Number(data.bcv) : null, updated_at: data?.updated_at };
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
