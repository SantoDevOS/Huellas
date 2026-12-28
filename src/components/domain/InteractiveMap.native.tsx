import React from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';

import { colors } from '@/theme/tokens';

import type { InteractiveMapProps } from './InteractiveMap.types';

/**
 * Implementación nativa de mapa para iOS y Android.
 * Usa el proveedor predeterminado de cada plataforma (Apple Maps en iOS / Google Maps en Android),
 * evitando costos o claves adicionales durante el MVP.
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
  const getPinColor = (kind: 'lost' | 'found' | 'sighting') => {
    if (kind === 'lost') return colors.emergency;
    if (kind === 'found') return colors.primary;
    return colors.sighting;
  };

  return (
    <View style={[styles.container, height ? { height } : styles.flex]}>
      <MapView
        style={styles.map}
        initialRegion={{
          latitude: center.latitude,
          longitude: center.longitude,
          latitudeDelta: radiusKm ? Math.max(0.025, radiusKm * 0.024) : 0.038,
          longitudeDelta: radiusKm ? Math.max(0.025, radiusKm * 0.024) : 0.038,
        }}
        onPress={(e) => {
          if (pickerMode && onPickCoordinate) {
            onPickCoordinate(e.nativeEvent.coordinate);
          }
        }}
      >
        {radiusKm ? (
          <Circle
            center={pickedCoordinate ?? center}
            radius={radiusKm * 1000}
            strokeColor="rgba(66, 107, 85, 0.7)"
            fillColor="rgba(131, 165, 138, 0.18)"
            strokeWidth={2}
          />
        ) : null}

        {pickerMode && pickedCoordinate ? (
          <Marker
            coordinate={pickedCoordinate}
            draggable
            pinColor={colors.emergency}
            title="Ubicación seleccionada"
            onDragEnd={(e) => onPickCoordinate?.(e.nativeEvent.coordinate)}
          />
        ) : null}

        {!pickerMode &&
          markers.map((marker) => (
            <Marker
              key={marker.id}
              coordinate={marker.coordinate}
              title={marker.title}
              description={marker.subtitle}
              pinColor={getPinColor(marker.kind)}
              opacity={selectedMarkerId && selectedMarkerId !== marker.id ? 0.65 : 1}
              onPress={() => onSelectMarker?.(marker.id)}
            />
          ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: colors.primarySoft,
  },
  flex: {
    flex: 1,
  },
  map: {
    width: '100%',
    height: '100%',
  },
});
