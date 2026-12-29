import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

import { colors } from '@/theme/tokens';

import type { InteractiveMapProps } from './InteractiveMap.types';

const LeafletWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

function zoomFromProps(radiusKm?: number, pickerMode?: boolean): number {
  if (radiusKm) {
    if (radiusKm <= 1) return 15;
    if (radiusKm <= 3) return 13;
    if (radiusKm <= 5) return 12;
    return 11;
  }
  return pickerMode ? 16 : 13;
}

function buildLeafletHtml(initialLat: number, initialLng: number, initialZoom: number): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #EFECE3; }
    .pin-dot {
      border-radius: 50%;
      border: 3px solid #FFFFFF;
      box-shadow: 0 3px 10px rgba(38, 51, 44, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: transform 0.15s ease;
    }
    .pin-selected {
      transform: scale(1.22);
      border-width: 3.5px;
    }
    .leaflet-control-attribution {
      font-size: 9px !important;
      background: rgba(255,255,255,0.75) !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map('map', { zoomControl: true }).setView([${initialLat}, ${initialLng}], ${initialZoom});
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    var markersLayer = L.layerGroup().addTo(map);
    var pickerMarker = null;
    var radiusCircle = null;
    var isPickerMode = false;

    function send(payload) {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }

    function pinColor(kind) {
      if (kind === 'lost') return '${colors.emergency}';
      if (kind === 'found') return '${colors.primary}';
      return '${colors.sighting}';
    }

    function makeIcon(color, selected, size) {
      return L.divIcon({
        className: '',
        html: '<div class="pin-dot' + (selected ? ' pin-selected' : '') + '" style="background:' + color + ';width:' + size + 'px;height:' + size + 'px;"></div>',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
      });
    }

    map.on('click', function (e) {
      if (!isPickerMode) return;
      send({
        type: 'pick',
        latitude: Number(e.latlng.lat.toFixed(6)),
        longitude: Number(e.latlng.lng.toFixed(6))
      });
    });

    window.huellasUpdate = function (state) {
      isPickerMode = Boolean(state.pickerMode);

      if (state.center && typeof state.center.latitude === 'number') {
        map.setView([state.center.latitude, state.center.longitude], state.zoom || map.getZoom(), { animate: true });
      }

      markersLayer.clearLayers();

      if (radiusCircle) {
        map.removeLayer(radiusCircle);
        radiusCircle = null;
      }

      if (state.radiusKm && state.circleCenter) {
        radiusCircle = L.circle([state.circleCenter.latitude, state.circleCenter.longitude], {
          radius: state.radiusKm * 1000,
          color: 'rgba(66, 107, 85, 0.75)',
          fillColor: 'rgba(131, 165, 138, 0.2)',
          weight: 2
        }).addTo(map);
      }

      if (isPickerMode && state.pickedCoordinate) {
        var pc = state.pickedCoordinate;
        if (pickerMarker) {
          pickerMarker.setLatLng([pc.latitude, pc.longitude]);
        } else {
          pickerMarker = L.marker([pc.latitude, pc.longitude], {
            draggable: true,
            icon: makeIcon('${colors.emergency}', true, 24)
          }).addTo(map);
          pickerMarker.on('dragend', function (ev) {
            var pos = ev.target.getLatLng();
            send({
              type: 'pick',
              latitude: Number(pos.lat.toFixed(6)),
              longitude: Number(pos.lng.toFixed(6))
            });
          });
        }
      } else if (pickerMarker) {
        map.removeLayer(pickerMarker);
        pickerMarker = null;
      }

      if (!isPickerMode && Array.isArray(state.markers)) {
        state.markers.forEach(function (m) {
          var isSel = state.selectedMarkerId === m.id;
          var marker = L.marker([m.coordinate.latitude, m.coordinate.longitude], {
            icon: makeIcon(pinColor(m.kind), isSel, isSel ? 24 : 20)
          }).addTo(markersLayer);
          marker.on('click', function () {
            send({ type: 'select', id: m.id });
          });
        });
      }
    };

    send({ type: 'ready' });
  </script>
</body>
</html>`;
}

/**
 * Mapa nativo gratuito para iOS y Android basado en OpenStreetMap + Leaflet (WebView).
 *
 * Por qué reemplazamos `react-native-maps`:
 * Evita el crash nativo `API key not found` en APKs de Android y elimina cualquier
 * costo o requisito de tarjeta de crédito en Google Cloud Console durante el MVP.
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
  const webViewRef = useRef<WebView | null>(null);
  const [ready, setReady] = useState(false);

  const zoom = zoomFromProps(radiusKm, pickerMode);
  const [html] = useState(() => buildLeafletHtml(center.latitude, center.longitude, zoom));

  useEffect(() => {
    if (!ready || !webViewRef.current) return;

    const payload = {
      center,
      zoom,
      pickerMode,
      pickedCoordinate: pickedCoordinate ?? null,
      circleCenter: pickedCoordinate ?? center,
      radiusKm: radiusKm ?? null,
      selectedMarkerId: selectedMarkerId ?? null,
      markers,
    };

    webViewRef.current.injectJavaScript(
      `window.huellasUpdate && window.huellasUpdate(${JSON.stringify(payload)}); true;`,
    );
  }, [ready, center, zoom, pickerMode, pickedCoordinate, radiusKm, selectedMarkerId, markers]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as
        | { type: 'ready' }
        | { type: 'pick'; latitude: number; longitude: number }
        | { type: 'select'; id: string };

      if (msg.type === 'ready') {
        setReady(true);
      } else if (msg.type === 'pick' && onPickCoordinate) {
        onPickCoordinate({ latitude: msg.latitude, longitude: msg.longitude });
      } else if (msg.type === 'select' && onSelectMarker) {
        onSelectMarker(msg.id);
      }
    } catch {
      // Ignorar mensajes malformados
    }
  };

  return (
    <View style={[styles.container, height ? { height } : styles.flex]}>
      <LeafletWebView
        ref={webViewRef}
        source={{ html }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        scrollEnabled={false}
        onMessage={handleMessage}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        )}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
  },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
});
