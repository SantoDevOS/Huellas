import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { env } from './env';

const CHUNK_SIZE = 1800;

/**
 * Adaptador de almacenamiento seguro con fragmentación (chunking).
 *
 * Por qué fragmentamos:
 * Android Keystore / expo-secure-store limita cada entrada a ~2048 bytes.
 * Como el JWT + refresh token de Supabase puede superar ese límite si el
 * usuario tiene metadatos largos, dividimos el valor en bloques cifrados
 * de 1800 caracteres para evitar errores en dispositivos reales.
 */
async function setChunkedSecureItem(key: string, value: string): Promise<void> {
  const previousCountRaw = await SecureStore.getItemAsync(`${key}__chunks`);
  const previousCount = previousCountRaw ? Number(previousCountRaw) : 0;

  const chunks: string[] = [];
  for (let i = 0; i < value.length; i += CHUNK_SIZE) {
    chunks.push(value.slice(i, i + CHUNK_SIZE));
  }

  for (let i = 0; i < chunks.length; i += 1) {
    await SecureStore.setItemAsync(`${key}__${i}`, chunks[i]);
  }
  await SecureStore.setItemAsync(`${key}__chunks`, String(chunks.length));

  // Limpiar bloques sobrantes si el nuevo valor es más corto
  for (let i = chunks.length; i < previousCount; i += 1) {
    await SecureStore.deleteItemAsync(`${key}__${i}`);
  }
}

async function getChunkedSecureItem(key: string): Promise<string | null> {
  const countRaw = await SecureStore.getItemAsync(`${key}__chunks`);
  if (!countRaw) return null;

  const count = Number(countRaw);
  if (!Number.isFinite(count) || count <= 0) return null;

  const parts: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const part = await SecureStore.getItemAsync(`${key}__${i}`);
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join('');
}

async function removeChunkedSecureItem(key: string): Promise<void> {
  const countRaw = await SecureStore.getItemAsync(`${key}__chunks`);
  const count = countRaw ? Number(countRaw) : 0;

  for (let i = 0; i < count; i += 1) {
    await SecureStore.deleteItemAsync(`${key}__${i}`);
  }
  await SecureStore.deleteItemAsync(`${key}__chunks`);
}

const secureStorageAdapter = {
  getItem: (key: string) => {
    if (Platform.OS === 'web') {
      try {
        return Promise.resolve(globalThis.localStorage?.getItem(key) ?? null);
      } catch {
        return Promise.resolve(null);
      }
    }
    return getChunkedSecureItem(key);
  },
  setItem: (key: string, value: string) => {
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.setItem(key, value);
      } catch {
        // Ignore storage quota / SSR errors
      }
      return Promise.resolve();
    }
    return setChunkedSecureItem(key, value);
  },
  removeItem: (key: string) => {
    if (Platform.OS === 'web') {
      try {
        globalThis.localStorage?.removeItem(key);
      } catch {
        // Ignore SSR errors
      }
      return Promise.resolve();
    }
    return removeChunkedSecureItem(key);
  },
};

export const supabase = createClient(
  env.supabaseUrl || 'https://placeholder.supabase.co',
  env.supabaseAnonKey || 'placeholder-anon-key',
  {
    auth: {
      storage: secureStorageAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);
