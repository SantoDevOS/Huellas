import type { ImageSource } from 'expo-image';

/**
 * Mapeo de claves DEMO (`demo://...`) a imágenes locales empaquetadas en `assets/demo/`.
 * Son fotos generadas exclusivamente para demostración y funcionan 100% sin conexión.
 */
export const DEMO_IMAGE_MAP: Record<string, ImageSource | number> = {
  'demo://luna': require('../../../assets/demo/luna.jpg'),
  'demo://milo': require('../../../assets/demo/milo.jpg'),
  'demo://bruno': require('../../../assets/demo/bruno.jpg'),
  'demo://nina': require('../../../assets/demo/nina.jpg'),
  'demo://rocky': require('../../../assets/demo/rocky.jpg'),
};

export function resolveReportImage(uri?: string): ImageSource | number | null {
  if (!uri) return null;
  if (uri.startsWith('demo://')) {
    return DEMO_IMAGE_MAP[uri] ?? null;
  }
  return { uri };
}
