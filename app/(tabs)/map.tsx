import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { InteractiveMap } from '@/components/domain/InteractiveMap';
import type { MapMarkerItem } from '@/components/domain/InteractiveMap.types';
import { Screen } from '@/components/layout/Screen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ALERT_RADII, DEFAULT_MAP_CENTER, IS_DEMO_MODE } from '@/constants/config';
import { resolveReportImage } from '@/data/demo/demoImages';
import {
  useAllSightings,
  useNearbyReports,
  useNearbySightings,
  useReportsList,
  useUserLocations,
} from '@/features/reports/hooks';
import { formatDistance, getReportTitle, getSpeciesLabel } from '@/lib/formatters';
import { getCurrentForegroundLocation } from '@/lib/location';
import { colors, radii, shadows, spacing, typography } from '@/theme/tokens';
import type { AlertRadiusKm, Coordinates, PetReport, Sighting } from '@/types/domain';

type MapCategory = 'all' | 'lost' | 'found' | 'sighting';

export default function MapScreen() {
  const router = useRouter();
  const [category, setCategory] = useState<MapCategory>('all');
  const [radiusKm, setRadiusKm] = useState<AlertRadiusKm>(5);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [gpsCenter, setGpsCenter] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);

  const locationsQuery = useUserLocations();
  const activeZone = useMemo(
    () => (locationsQuery.data ?? []).find((z) => z.isActive) ?? null,
    [locationsQuery.data],
  );

  // Centro de referencia para consultas PostGIS: GPS actual > primera zona activa > null
  const filterCenter = gpsCenter ?? activeZone?.location ?? null;

  const nearbyReportsQuery = useNearbyReports(
    filterCenter,
    radiusKm,
    category === 'lost' || category === 'found' ? category : 'all',
  );
  const nearbySightingsQuery = useNearbySightings(filterCenter, radiusKm);

  // Fallback mientras el usuario no comparte GPS ni tiene zonas guardadas
  const fallbackReportsQuery = useReportsList('all');
  const fallbackSightingsQuery = useAllSightings();

  const effectiveReports = useMemo(
    () => (filterCenter ? nearbyReportsQuery.data ?? [] : fallbackReportsQuery.data ?? []),
    [filterCenter, nearbyReportsQuery.data, fallbackReportsQuery.data],
  );

  const effectiveSightings = useMemo(
    () => (filterCenter ? nearbySightingsQuery.data ?? [] : fallbackSightingsQuery.data ?? []),
    [filterCenter, nearbySightingsQuery.data, fallbackSightingsQuery.data],
  );

  const reportsMap = useMemo(() => {
    const map = new Map<string, PetReport>();
    effectiveReports.forEach((r) => map.set(r.id, r));
    (fallbackReportsQuery.data ?? []).forEach((r) => {
      if (!map.has(r.id)) map.set(r.id, r);
    });
    return map;
  }, [effectiveReports, fallbackReportsQuery.data]);

  const markers: MapMarkerItem[] = useMemo(() => {
    const items: MapMarkerItem[] = [];

    effectiveReports.forEach((r) => {
      if (r.status === 'closed') return;
      const isFound = r.reportType === 'found' || r.status === 'reunited';
      const kind: 'lost' | 'found' = isFound ? 'found' : 'lost';
      if (category !== 'all' && category !== kind) return;

      items.push({
        id: `report:${r.id}`,
        coordinate: r.publicLocation,
        kind,
        title: getReportTitle(r),
        subtitle: r.approxArea,
      });
    });

    if (category === 'all' || category === 'sighting') {
      effectiveSightings.forEach((s) => {
        const parent = reportsMap.get(s.petReportId);
        if (!parent) return;
        items.push({
          id: `sighting:${s.id}`,
          coordinate: s.location,
          kind: 'sighting',
          title: `Avistamiento · ${getReportTitle(parent)}`,
          subtitle: s.approxArea,
        });
      });
    }

    return items;
  }, [effectiveReports, effectiveSightings, category, reportsMap]);

  const mapCenter = useMemo(() => {
    if (selectedId) {
      const selected = markers.find((m) => m.id === selectedId);
      if (selected) return selected.coordinate;
    }
    if (filterCenter) return filterCenter;
    if (markers.length > 0) return markers[0].coordinate;
    return DEFAULT_MAP_CENTER;
  }, [selectedId, markers, filterCenter]);

  const selectedEntity: { report: PetReport; sighting?: Sighting } | null = useMemo(() => {
    if (!selectedId) return null;
    if (selectedId.startsWith('report:')) {
      const report = reportsMap.get(selectedId.replace('report:', ''));
      return report ? { report } : null;
    }
    if (selectedId.startsWith('sighting:')) {
      const sighting = effectiveSightings.find(
        (s) => s.id === selectedId.replace('sighting:', ''),
      );
      if (!sighting) return null;
      const report = reportsMap.get(sighting.petReportId);
      return report ? { report, sighting } : null;
    }
    return null;
  }, [selectedId, reportsMap, effectiveSightings]);

  const handleUseMyLocation = async () => {
    setLocating(true);
    try {
      const res = await getCurrentForegroundLocation();
      if (!res.ok) {
        Alert.alert('Ubicación', res.message);
        return;
      }
      setSelectedId(null);
      setGpsCenter(res.coordinate);
    } finally {
      setLocating(false);
    }
  };

  const handleRefresh = () => {
    if (filterCenter) {
      nearbyReportsQuery.refetch();
      nearbySightingsQuery.refetch();
    } else {
      fallbackReportsQuery.refetch();
      fallbackSightingsQuery.refetch();
    }
  };

  const subtitleText = gpsCenter
    ? `Desde tu GPS actual · Radio ${radiusKm} km`
    : activeZone
      ? `Desde ${activeZone.label} · Radio ${radiusKm} km`
      : `Todos los reportes visibles${IS_DEMO_MODE ? ' (DEMO)' : ''}`;

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Mapa cercano</Text>
            <Text style={styles.subtitle}>{subtitleText}</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={handleUseMyLocation}
              disabled={locating}
              style={styles.iconActionBtn}
              hitSlop={8}
              accessibilityLabel="Centrar en mi ubicación actual"
            >
              {locating ? (
                <ActivityIndicator size="small" color={colors.primaryDark} />
              ) : (
                <Ionicons
                  name={gpsCenter ? 'locate' : 'locate-outline'}
                  size={20}
                  color={colors.primaryDark}
                />
              )}
            </Pressable>
            <Pressable onPress={handleRefresh} style={styles.iconActionBtn} hitSlop={8}>
              <Ionicons name="refresh" size={20} color={colors.primaryDark} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <Chip label="Todos" selected={category === 'all'} onPress={() => setCategory('all')} />
          <Chip
            label="Perdidos"
            tone="emergency"
            selected={category === 'lost'}
            onPress={() => setCategory('lost')}
          />
          <Chip
            label="Encontrados"
            selected={category === 'found'}
            onPress={() => setCategory('found')}
          />
          <Chip
            label="Avistamientos"
            tone="sighting"
            selected={category === 'sighting'}
            onPress={() => setCategory('sighting')}
          />
        </ScrollView>

        <View style={styles.radiusRow}>
          <Text style={styles.radiusLabel}>Radio:</Text>
          <View style={styles.radiusButtons}>
            {ALERT_RADII.map((km) => (
              <Pressable
                key={km}
                onPress={() => setRadiusKm(km)}
                style={[styles.radiusPill, radiusKm === km && styles.radiusPillActive]}
              >
                <Text style={[styles.radiusText, radiusKm === km && styles.radiusTextActive]}>
                  {km} km
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.mapWrap}>
        <InteractiveMap
          center={mapCenter}
          markers={markers}
          selectedMarkerId={selectedId}
          onSelectMarker={(id) => setSelectedId(id)}
          radiusKm={filterCenter ? radiusKm : undefined}
        />

        {!filterCenter ? (
          <Pressable onPress={handleUseMyLocation} style={styles.gpsPromptBar}>
            <Ionicons name="locate" size={16} color={colors.primary} />
            <Text style={styles.gpsPromptText}>
              Tocá para filtrar por distancia real con tu GPS (PostGIS)
            </Text>
          </Pressable>
        ) : null}

        {/* Leyenda discreta */}
        <View style={styles.legend}>
          <LegendDot color={colors.emergency} label="Perdido" />
          <LegendDot color={colors.primary} label="Encontrado" />
          <LegendDot color={colors.sighting} label="Avistamiento" />
        </View>

        {selectedEntity ? (
          <View style={styles.previewCard}>
            <Pressable onPress={() => setSelectedId(null)} style={styles.closePreview}>
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>

            <View style={styles.previewRow}>
              {resolveReportImage(selectedEntity.report.photos[0]?.uri) ? (
                <Image
                  source={resolveReportImage(selectedEntity.report.photos[0]?.uri)!}
                  style={styles.previewThumb}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.previewThumb, styles.thumbFallback]}>
                  <Ionicons name="paw" size={24} color={colors.primary} />
                </View>
              )}

              <View style={styles.previewBody}>
                <Badge
                  label={
                    selectedEntity.sighting
                      ? 'Avistamiento'
                      : selectedEntity.report.reportType === 'found' ||
                          selectedEntity.report.status === 'reunited'
                        ? 'Encontrado'
                        : 'Perdido'
                  }
                  tone={
                    selectedEntity.sighting
                      ? 'sighting'
                      : selectedEntity.report.reportType === 'found' ||
                          selectedEntity.report.status === 'reunited'
                        ? 'found'
                        : 'lost'
                  }
                />
                <Text style={styles.previewTitle} numberOfLines={1}>
                  {getReportTitle(selectedEntity.report)}
                </Text>
                <Text style={styles.previewMeta} numberOfLines={1}>
                  {selectedEntity.sighting
                    ? selectedEntity.sighting.approxArea
                    : `${getSpeciesLabel(selectedEntity.report.species)} · ${selectedEntity.report.approxArea}`}
                </Text>
                {!selectedEntity.sighting && selectedEntity.report.distanceMeters !== undefined ? (
                  <Text style={styles.previewDist}>
                    {formatDistance(selectedEntity.report.distanceMeters)}
                  </Text>
                ) : null}
              </View>
            </View>

            <Button
              title="Ver reporte completo"
              size="sm"
              fullWidth
              onPress={() => router.push(`/report/${selectedEntity.report.id}`)}
            />
          </View>
        ) : (
          <View style={styles.hintBar}>
            <Ionicons name="hand-left-outline" size={16} color={colors.primaryDark} />
            <Text style={styles.hintText}>
              {markers.length} {markers.length === 1 ? 'marcador' : 'marcadores'} en pantalla · Tocá uno para ver el resumen
            </Text>
          </View>
        )}
      </View>
    </Screen>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.xs + 2,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  title: {
    ...typography.h2,
    color: colors.text,
  },
  subtitle: {
    ...typography.small,
    fontWeight: '500',
    color: colors.textMuted,
  },
  iconActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    gap: spacing.xs,
  },
  radiusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  radiusLabel: {
    ...typography.small,
    color: colors.textSecondary,
  },
  radiusButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  radiusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  radiusPillActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  radiusText: {
    ...typography.small,
    color: colors.textSecondary,
  },
  radiusTextActive: {
    color: colors.white,
  },
  mapWrap: {
    flex: 1,
    position: 'relative',
  },
  gpsPromptBar: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.95)',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: '#CFE0D5',
    ...shadows.card,
  },
  gpsPromptText: {
    flex: 1,
    ...typography.small,
    color: colors.primaryDark,
  },
  legend: {
    position: 'absolute',
    bottom: 16,
    right: spacing.md,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.md,
    flexDirection: 'row',
    gap: spacing.sm,
    ...shadows.card,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  legendText: {
    ...typography.small,
    fontSize: 11,
    color: colors.textSecondary,
  },
  hintBar: {
    position: 'absolute',
    bottom: 54,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    ...shadows.card,
  },
  hintText: {
    flex: 1,
    ...typography.small,
    color: colors.text,
  },
  previewCard: {
    position: 'absolute',
    bottom: spacing.md,
    left: spacing.md,
    right: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.elevated,
  },
  closePreview: {
    position: 'absolute',
    top: spacing.xs + 2,
    right: spacing.xs + 2,
    zIndex: 2,
    padding: 4,
  },
  previewRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  previewThumb: {
    width: 72,
    height: 72,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  previewBody: {
    flex: 1,
    gap: 3,
    paddingRight: spacing.lg,
  },
  previewTitle: {
    ...typography.h3,
    color: colors.text,
  },
  previewMeta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  previewDist: {
    ...typography.small,
    color: colors.primaryDark,
  },
});
