import * as Location from 'expo-location';
import { Platform } from 'react-native';

import type { Coordinates } from '@/types/domain';

export type ForegroundLocationResult =
  | { ok: true; coordinate: Coordinates }
  | { ok: false; reason: 'denied' | 'unavailable'; message: string };

export interface GeocodeSearchResult {
  coordinate: Coordinates;
  suggestedArea: string;
}

/**
 * Solicita permiso en PRIMER PLANO únicamente (nunca background location)
 * y devuelve la ubicación actual aproximada del dispositivo.
 */
export async function getCurrentForegroundLocation(): Promise<ForegroundLocationResult> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        ok: false,
        reason: 'denied',
        message:
          'Permiso de ubicación denegado. Podés buscar una dirección o mover el pin manualmente en el mapa.',
      };
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    return {
      ok: true,
      coordinate: {
        latitude: Number(position.coords.latitude.toFixed(6)),
        longitude: Number(position.coords.longitude.toFixed(6)),
      },
    };
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
      message:
        'No pudimos obtener tu ubicación GPS en este momento. Verificá que el GPS esté encendido o buscá tu dirección.',
    };
  }
}

/**
 * Construye una etiqueta de zona aproximada (sin número exacto de puerta)
 * para preservar la privacidad desde el momento de crear el reporte.
 */
export async function reverseGeocodeToArea(coord: Coordinates): Promise<string | null> {
  try {
    if (Platform.OS !== 'web') {
      const results = await Location.reverseGeocodeAsync(coord);
      const first = results[0];
      if (first) {
        const locality = first.city || first.subregion || first.region || '';
        const area = first.district || first.street || '';
        const parts = [locality, area ? `Cerca de ${area}` : ''].filter(Boolean);
        if (parts.length > 0) return parts.join(' · ');
      }
    }

    const url = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=16&addressdetails=1&lat=${coord.latitude}&lon=${coord.longitude}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      address?: {
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        village?: string;
        road?: string;
      };
    };
    const addr = data.address;
    if (!addr) return null;
    const city = addr.city || addr.town || addr.village || addr.suburb || '';
    const ref = addr.neighbourhood || addr.road || '';
    const parts = [city, ref ? `Cerca de ${ref}` : ''].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : null;
  } catch {
    return null;
  }
}

/**
 * Convierte una dirección escrita (ej: "Piñero 1375, José C. Paz") en coordenadas reales.
 * Usa el geocodificador nativo de iOS/Android primero (sin API key extra) y
 * cae a OpenStreetMap Nominatim en Web o si el geocodificador nativo no devuelve resultados.
 */
export async function geocodeAddress(query: string): Promise<GeocodeSearchResult | null> {
  const cleaned = query.trim();
  if (cleaned.length < 3) return null;

  if (Platform.OS !== 'web') {
    try {
      const nativeResults = await Location.geocodeAsync(cleaned);
      const first = nativeResults[0];
      if (first) {
        const coordinate: Coordinates = {
          latitude: Number(first.latitude.toFixed(6)),
          longitude: Number(first.longitude.toFixed(6)),
        };
        const suggestedArea = (await reverseGeocodeToArea(coordinate)) ?? cleaned;
        return { coordinate, suggestedArea };
      }
    } catch {
      // Continuar con fallback Nominatim
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&addressdetails=1&q=${encodeURIComponent(
      cleaned,
    )}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      lat: string;
      lon: string;
      display_name?: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        city?: string;
        town?: string;
        village?: string;
        road?: string;
      };
    }[];
    const match = data[0];
    if (!match) return null;

    const coordinate: Coordinates = {
      latitude: Number(Number(match.lat).toFixed(6)),
      longitude: Number(Number(match.lon).toFixed(6)),
    };

    const addr = match.address;
    const city = addr?.city || addr?.town || addr?.village || addr?.suburb || '';
    const ref = addr?.neighbourhood || addr?.road || '';
    const suggestedArea =
      [city, ref ? `Cerca de ${ref}` : ''].filter(Boolean).join(' · ') || cleaned;

    return { coordinate, suggestedArea };
  } catch {
    return null;
  }
}
