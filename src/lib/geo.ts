import { APPROX_OFFSET_METERS_MAX, APPROX_OFFSET_METERS_MIN } from '@/constants/config';
import type { Coordinates } from '@/types/domain';

const EARTH_RADIUS_METERS = 6371000;

/**
 * Distancia aproximada en metros (Fórmula de Haversine).
 * Se usa únicamente en Fase 2 con datos DEMO.
 * En Fase 3/4 este cálculo y el filtrado por radio se ejecutarán en PostgreSQL + PostGIS (ST_DWithin).
 */
export function calculateDistanceMeters(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLon * sinLon;

  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Genera una coordenada pública aproximada desplazada 110–190 m.
 * IMPORTANTE: debe ejecutarse UNA sola vez al crear el reporte y persistirse.
 * Nunca recalcular en cada consulta (previene ataques de triangulación promediando muestras).
 */
export function generateOncePublicLocation(exact: Coordinates): Coordinates {
  const angle = Math.random() * 2 * Math.PI;
  const distanceMeters =
    APPROX_OFFSET_METERS_MIN +
    Math.random() * (APPROX_OFFSET_METERS_MAX - APPROX_OFFSET_METERS_MIN);

  const dLat = (distanceMeters * Math.cos(angle)) / EARTH_RADIUS_METERS;
  const dLon =
    (distanceMeters * Math.sin(angle)) /
    (EARTH_RADIUS_METERS * Math.cos((exact.latitude * Math.PI) / 180));

  return {
    latitude: Number((exact.latitude + (dLat * 180) / Math.PI).toFixed(6)),
    longitude: Number((exact.longitude + (dLon * 180) / Math.PI).toFixed(6)),
  };
}
