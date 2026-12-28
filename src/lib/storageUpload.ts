import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { MAX_UPLOAD_BYTES, compressPhotoForUpload } from './imageCompression';
import { supabase } from './supabase';

export const PET_PHOTOS_BUCKET = 'pet-photos';

export function getPublicPhotoUrl(storagePath: string): string {
  const { data } = supabase.storage.from(PET_PHOTOS_BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

/**
 * Lee los bytes binarios reales de un archivo local de forma confiable.
 * En iOS/Android usamos `expo-file-system` (File.bytes()) para evitar los fallos
 * intermitentes de `fetch(localUri).arrayBuffer()` en algunos dispositivos Android.
 */
async function readLocalImageBytes(uri: string): Promise<ArrayBuffer | Uint8Array> {
  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    return response.arrayBuffer();
  }
  const file = new File(uri);
  return file.bytes();
}

/**
 * Comprime y sube una fotografía al bucket `pet-photos` dentro de la carpeta
 * exclusiva del usuario (`<userId>/<scopeId>/<archivo>.jpg`) para cumplir RLS.
 */
export async function uploadCompressedPetPhoto(
  userId: string,
  scopeId: string,
  sourceUri: string,
): Promise<{ storagePath: string; publicUrl: string }> {
  const compressed = await compressPhotoForUpload(sourceUri);
  const body = await readLocalImageBytes(compressed.uri);

  if (body.byteLength === 0) {
    throw new Error('La fotografía seleccionada está vacía.');
  }
  if (body.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('La fotografía supera el límite máximo permitido de 5 MB.');
  }

  const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}.jpg`;
  const storagePath = `${userId}/${scopeId}/${fileName}`;

  const { error } = await supabase.storage
    .from(PET_PHOTOS_BUCKET)
    .upload(storagePath, body, {
      contentType: compressed.mimeType,
      upsert: false,
    });

  if (error) {
    throw new Error(`No pudimos subir la fotografía: ${error.message}`);
  }

  return {
    storagePath,
    publicUrl: getPublicPhotoUrl(storagePath),
  };
}
