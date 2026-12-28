import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  geocodeAddress,
  getCurrentForegroundLocation,
  reverseGeocodeToArea,
} from '@/lib/location';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import type { Coordinates } from '@/types/domain';

import { InteractiveMap } from './InteractiveMap';

interface LocationPickerFieldProps {
  value: Coordinates;
  onChange: (coord: Coordinates, suggestedArea?: string) => void;
  radiusKm?: number;
  height?: number;
  privacyNote?: string;
}

/**
 * Selector de ubicación reutilizable con:
 * - Búsqueda real de direcciones (Geocoding nativo + fallback Nominatim)
 * - Botón "Usar mi ubicación actual" (GPS foreground únicamente)
 * - Pin interactivo en el mapa con sugerencia de zona aproximada (sin nro. exacto)
 */
export function LocationPickerField({
  value,
  onChange,
  radiusKm,
  height = 230,
  privacyNote = 'Tocá el mapa, buscá una calle o usá tu GPS. Por privacidad no mostraremos tu dirección exacta.',
}: LocationPickerFieldProps) {
  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  );

  const handleSearch = async () => {
    const query = searchText.trim();
    if (query.length < 3) {
      setFeedback({
        kind: 'error',
        text: 'Escribí al menos 3 caracteres (ej: Piñero 1375, José C. Paz).',
      });
      return;
    }

    setSearching(true);
    setFeedback(null);
    try {
      const result = await geocodeAddress(query);
      if (!result) {
        setFeedback({
          kind: 'error',
          text: 'No encontramos esa dirección. Probá agregando barrio, ciudad o provincia.',
        });
        return;
      }
      onChange(result.coordinate, result.suggestedArea);
      setFeedback({
        kind: 'ok',
        text: `Pin ubicado en: ${result.suggestedArea}`,
      });
    } finally {
      setSearching(false);
    }
  };

  const handleUseGps = async () => {
    setLocating(true);
    setFeedback(null);
    try {
      const res = await getCurrentForegroundLocation();
      if (!res.ok) {
        setFeedback({ kind: 'error', text: res.message });
        return;
      }
      const area = (await reverseGeocodeToArea(res.coordinate)) ?? undefined;
      onChange(res.coordinate, area);
      setFeedback({
        kind: 'ok',
        text: area
          ? `Ubicación GPS aplicada: ${area}`
          : 'Ubicación GPS aplicada en el mapa.',
      });
    } finally {
      setLocating(false);
    }
  };

  const handleTapMap = async (coord: Coordinates) => {
    onChange(coord);
    const area = await reverseGeocodeToArea(coord);
    if (area) {
      onChange(coord, area);
      setFeedback({ kind: 'ok', text: `Pin movido a: ${area}` });
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.searchRow}>
        <View style={styles.searchInputWrap}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Buscar calle y ciudad (ej: Piñero 1375, José C. Paz)"
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            onSubmitEditing={handleSearch}
            style={styles.searchInput}
          />
        </View>
        <Pressable
          onPress={handleSearch}
          disabled={searching}
          style={({ pressed }) => [styles.searchBtn, pressed && styles.pressed]}
        >
          {searching ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Text style={styles.searchBtnText}>Buscar</Text>
          )}
        </Pressable>
      </View>

      <Pressable
        onPress={handleUseGps}
        disabled={locating}
        style={({ pressed }) => [styles.gpsBtn, pressed && styles.pressed]}
      >
        {locating ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Ionicons name="locate" size={17} color={colors.primary} />
        )}
        <Text style={styles.gpsBtnText}>
          {locating ? 'Obteniendo ubicación...' : 'Usar mi ubicación actual (GPS)'}
        </Text>
      </Pressable>

      <View style={styles.mapBox}>
        <InteractiveMap
          center={value}
          pickerMode
          pickedCoordinate={value}
          onPickCoordinate={handleTapMap}
          radiusKm={radiusKm}
          height={height}
        />
      </View>

      {feedback ? (
        <View
          style={[
            styles.feedbackBox,
            feedback.kind === 'error' ? styles.feedbackError : styles.feedbackOk,
          ]}
        >
          <Ionicons
            name={feedback.kind === 'error' ? 'alert-circle-outline' : 'checkmark-circle-outline'}
            size={15}
            color={feedback.kind === 'error' ? colors.emergencyDark : colors.primaryDark}
          />
          <Text
            style={[
              styles.feedbackText,
              {
                color:
                  feedback.kind === 'error' ? colors.emergencyDark : colors.primaryDark,
              },
            ]}
          >
            {feedback.text}
          </Text>
        </View>
      ) : null}

      <Text style={styles.privacyHint}>{privacyNote}</Text>
      <Text style={styles.coordHint}>
        Coordenada privada del pin: {value.latitude.toFixed(5)}, {value.longitude.toFixed(5)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs + 2,
  },
  searchRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
  },
  searchInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    ...typography.caption,
    fontSize: 14,
    fontWeight: '400',
    color: colors.text,
    paddingVertical: 6,
  },
  searchBtn: {
    backgroundColor: colors.primary,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.white,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.sm,
    paddingVertical: spacing.xs + 2,
    borderWidth: 1,
    borderColor: '#CFE0D5',
  },
  gpsBtnText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  mapBox: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
  },
  feedbackOk: {
    backgroundColor: colors.primarySoft,
  },
  feedbackError: {
    backgroundColor: colors.emergencySoft,
  },
  feedbackText: {
    flex: 1,
    ...typography.small,
    fontWeight: '600',
  },
  privacyHint: {
    ...typography.small,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  coordHint: {
    ...typography.small,
    fontSize: 11,
    fontWeight: '500',
    color: colors.textMuted,
  },
  pressed: {
    opacity: 0.85,
  },
});
