/**
 * Barrel por defecto para TypeScript.
 * En tiempo de ejecución Metro selecciona automáticamente:
 * - `InteractiveMap.native.tsx` en iOS y Android (react-native-maps)
 * - `InteractiveMap.web.tsx` en Web (vista previa interactiva DEMO)
 */
export { InteractiveMap } from './InteractiveMap.native';
export type { InteractiveMapProps, MapMarkerItem } from './InteractiveMap.types';
