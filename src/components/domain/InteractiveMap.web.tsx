import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

import { colors, radii, shadows, spacing, typography } from '@/theme/tokens';

import type { InteractiveMapProps } from './InteractiveMap.types';

/**
 * Vista previa interactiva de mapa para Web (Fase 2 DEMO).
 * En iOS y Android se utiliza automáticamente `InteractiveMap.native.tsx` con `react-native-maps`.
 */
export function InteractiveMap({
  center,
  markers = [],
  selectedMarkerId,
  onSelectMarker,
  pickerMode = false,
  pickedCoordinate,
  onPickCoordinate,
  radiusKm,
  height,
}: InteractiveMapProps) {
  const [size, setSize] = useState({ width: 320, height: height ?? 320 });

  const spanLat = 0.032;
  const spanLng = 0.04;

  const toPosition = (coord: { latitude: number; longitude: number }) => {
    const xPct = 0.5 + (coord.longitude - center.longitude) / spanLng;
    const yPct = 0.5 - (coord.latitude - center.latitude) / spanLat;
    return {
      left: Math.max(8, Math.min(92, xPct * 100)),
      top: Math.max(10, Math.min(88, yPct * 100)),
    };
  };

  const handleLayout = (e: LayoutChangeEvent) => {
    setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
  };

  const handlePress = (e: GestureResponderEvent) => {
    if (!pickerMode || !onPickCoordinate) return;
    const { locationX, locationY } = e.nativeEvent;
    const lng = center.longitude + (locationX / size.width - 0.5) * spanLng;
    const lat = center.latitude - (locationY / size.height - 0.5) * spanLat;
    onPickCoordinate({
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
    });
  };

  const getPinColor = (kind: 'lost' | 'found' | 'sighting') => {
    if (kind === 'lost') return colors.emergency;
    if (kind === 'found') return colors.primary;
    return colors.sighting;
  };

  return (
    <Pressable
      onLayout={handleLayout}
      onPress={handlePress}
      style={[styles.canvas, height ? { height } : styles.flex]}
    >
      {/* Cuadrícula cartográfica sutil */}
      <View style={styles.gridOverlay} pointerEvents="none">
        {[20, 40, 60, 80].map((pct) => (
          <View key={`h-${pct}`} style={[styles.gridLineH, { top: `${pct}%` }]} />
        ))}
        {[20, 40, 60, 80].map((pct) => (
          <View key={`v-${pct}`} style={[styles.gridLineV, { left: `${pct}%` }]} />
        ))}
        <View style={styles.roadA} />
        <View style={styles.roadB} />
        <View style={styles.park} />
      </View>

      {radiusKm ? (
        <View
          pointerEvents="none"
          style={[
            styles.radiusRing,
            {
              width: Math.min(size.width * 0.85, 80 + radiusKm * 28),
              height: Math.min(size.width * 0.85, 80 + radiusKm * 28),
              borderRadius: 999,
            },
          ]}
        />
      ) : null}

      <View style={styles.webBadge} pointerEvents="none">
        <Ionicons name="map-outline" size={13} color={colors.primaryDark} />
        <Text style={styles.webBadgeText}>
          {pickerMode
            ? 'Vista DEMO Web · Tocá el plano para mover el pin'
            : 'Vista previa Web · Apple/Google Maps nativo en iOS/Android'}
        </Text>
      </View>

      {pickerMode && pickedCoordinate ? (
        <View
          pointerEvents="none"
          style={[
            styles.pinWrap,
            {
              left: `${toPosition(pickedCoordinate).left}%`,
              top: `${toPosition(pickedCoordinate).top}%`,
            },
          ]}
        >
          <View style={[styles.pin, { backgroundColor: colors.emergency }]}>
            <Ionicons name="location" size={18} color={colors.white} />
          </View>
        </View>
      ) : null}

      {!pickerMode &&
        markers.map((marker) => {
          const pos = toPosition(marker.coordinate);
          const isSelected = selectedMarkerId === marker.id;
          return (
            <Pressable
              key={marker.id}
              onPress={() => onSelectMarker?.(marker.id)}
              style={[
                styles.pinWrap,
                { left: `${pos.left}%`, top: `${pos.top}%` },
                isSelected && styles.pinWrapSelected,
              ]}
            >
              <View
                style={[
                  styles.pin,
                  { backgroundColor: getPinColor(marker.kind) },
                  isSelected && styles.pinSelected,
                ]}
              >
                <Ionicons
                  name={
                    marker.kind === 'sighting'
                      ? 'eye'
                      : marker.kind === 'found'
                        ? 'checkmark'
                        : 'paw'
                  }
                  size={isSelected ? 17 : 14}
                  color={marker.kind === 'sighting' ? colors.text : colors.white}
                />
              </View>
            </Pressable>
          );
        })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  canvas: {
    width: '100%',
    backgroundColor: '#EAE6D8',
    overflow: 'hidden',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
  },
  gridOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  roadA: {
    position: 'absolute',
    left: -40,
    right: -40,
    top: '48%',
    height: 10,
    backgroundColor: 'rgba(255,255,255,0.85)',
    transform: [{ rotate: '-12deg' }],
  },
  roadB: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    left: '56%',
    width: 8,
    backgroundColor: 'rgba(255,255,255,0.75)',
    transform: [{ rotate: '18deg' }],
  },
  park: {
    position: 'absolute',
    width: 130,
    height: 90,
    borderRadius: 28,
    backgroundColor: 'rgba(131, 165, 138, 0.34)',
    top: '18%',
    left: '16%',
  },
  radiusRing: {
    position: 'absolute',
    backgroundColor: 'rgba(131, 165, 138, 0.2)',
    borderWidth: 2,
    borderColor: 'rgba(66, 107, 85, 0.6)',
  },
  webBadge: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.xs,
    right: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 5,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
    maxWidth: '94%',
    ...shadows.card,
  },
  webBadgeText: {
    ...typography.small,
    fontSize: 11,
    color: colors.primaryDark,
    flexShrink: 1,
  },
  pinWrap: {
    position: 'absolute',
    transform: [{ translateX: -17 }, { translateY: -17 }],
  },
  pinWrapSelected: {
    zIndex: 10,
    transform: [{ translateX: -20 }, { translateY: -20 }],
  },
  pin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2.5,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.elevated,
  },
  pinSelected: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
  },
});
