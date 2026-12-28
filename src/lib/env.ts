/**
 * Lectura centralizada de variables de entorno públicas de Expo.
 * Nunca agregar claves privadas (`service_role` / `sb_secret_...`) en este archivo.
 */

const rawUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const rawAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';
const rawUseDemo = process.env.EXPO_PUBLIC_USE_DEMO?.trim().toLowerCase() ?? 'true';

export const env = {
  supabaseUrl: rawUrl,
  supabaseAnonKey: rawAnonKey,
  useDemoMode: rawUseDemo !== 'false',
  isSupabaseConfigured: Boolean(rawUrl && rawAnonKey),
} as const;
