import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';

export const MAX_IMAGE_WIDTH = 1280;
export const IMAGE_JPEG_QUALITY = 0.75;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (debe coincidir con el bucket `pet-photos`)

export interface CompressedPhotoResult {
  uri: string;
  width: number;
  height: number;
  mimeType: 'image/jpeg';
}

/**
 * Redimensiona y comprime una fotografía antes de subirla a Supabase Storage.
 * Reduce drásticamente el consumo de datos móviles, el tiempo de subida y el espacio
 * de almacenamiento sin perder nitidez para identificar a la mascota.
 */
export async function compressPhotoForUpload(
  sourceUri: string,
): Promise<CompressedPhotoResult> {
  const result = await manipulateAsync(
    sourceUri,
    [{ resize: { width: MAX_IMAGE_WIDTH } }],
    { compress: IMAGE_JPEG_QUALITY, format: SaveFormat.JPEG },
  );

  return {
    uri: result.uri,
    width: result.width,
    height: result.height,
    mimeType: 'image/jpeg',
  };
}
