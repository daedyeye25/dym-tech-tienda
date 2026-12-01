import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** false cuando faltan las variables de entorno (la tienda muestra un aviso). */
export const supabaseConfigured = Boolean(url && anonKey);

// Solo la clave pública (anon). La service_role NUNCA va en el navegador.
export const supabase = createClient(url || 'https://sin-configurar.supabase.co', anonKey || 'sin-configurar', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'dym-admin-session' },
});
