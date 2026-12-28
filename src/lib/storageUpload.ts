import { MAX_UPLOAD_BYTES, compressPhotoForUpload } from './imageCompression';
import { supabase } from './supabase';

export const PET_PHOTOS_BUCKET = 'pet-photos';

export function getPublicPhotoUrl(storagePath: string): string {
  const { data } = supabase.storage.from(PET_PHOTOS_BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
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
  const response = await fetch(compressed.uri);
  const arrayBuffer = await response.arrayBuffer();

  if (arrayBuffer.byteLength === 0) {
    throw new Error('La fotografía seleccionada está vacía.');
  }
  if (arrayBuffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error('La fotografía supera el límite máximo permitido de 5 MB.');
  }

  const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}.jpg`;
  const storagePath = `${userId}/${scopeId}/${fileName}`;

  const { error } = await supabase.storage
    .from(PET_PHOTOS_BUCKET)
    .upload(storagePath, arrayBuffer, {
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
