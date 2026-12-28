import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { InteractiveMap } from '@/components/domain/InteractiveMap';
import type { MapMarkerItem } from '@/components/domain/InteractiveMap.types';
import { Screen } from '@/components/layout/Screen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { ALERT_RADII, DEFAULT_MAP_CENTER, IS_DEMO_MODE } from '@/constants/config';
import { resolveReportImage } from '@/data/demo/demoImages';
import { useAllSightings, useReportsList } from '@/features/reports/hooks';
import { formatDistance, getReportTitle, getSpeciesLabel } from '@/lib/formatters';
import { colors, radii, shadows, spacing, typography } from '@/theme/tokens';
import type { AlertRadiusKm, PetReport, Sighting } from '@/types/domain';

type MapCategory = 'all' | 'lost' | 'found' | 'sighting';

export default function MapScreen() {
  const router = useRouter();
  const [category, setCategory] = useState<MapCategory>('all');
  const [radiusKm, setRadiusKm] = useState<AlertRadiusKm>(5);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const reportsQuery = useReportsList('all');
  const sightingsQuery = useAllSightings();

  const reportsMap = useMemo(() => {
    const map = new Map<string, PetReport>();
    (reportsQuery.data ?? []).forEach((r) => map.set(r.id, r));
    return map;
  }, [reportsQuery.data]);

  const markers: MapMarkerItem[] = useMemo(() => {
    const items: MapMarkerItem[] = [];

    (reportsQuery.data ?? []).forEach((r) => {
      if (r.status === 'closed') return;
      if (r.distanceMeters !== undefined && r.distanceMeters > radiusKm * 1000) return;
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
      (sightingsQuery.data ?? []).forEach((s) => {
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
  }, [reportsQuery.data, sightingsQuery.data, category, radiusKm, reportsMap]);

  const mapCenter = useMemo(() => {
    if (selectedId) {
      const selected = markers.find((m) => m.id === selectedId);
      if (selected) return selected.coordinate;
    }
    if (markers.length > 0) {
      return markers[0].coordinate;
    }
    const firstReport = reportsQuery.data?.[0];
    if (firstReport) {
      return firstReport.publicLocation;
    }
    return DEFAULT_MAP_CENTER;
  }, [selectedId, markers, reportsQuery.data]);

  const selectedEntity: { report: PetReport; sighting?: Sighting } | null = useMemo(() => {
    if (!selectedId) return null;
    if (selectedId.startsWith('report:')) {
      const report = reportsMap.get(selectedId.replace('report:', ''));
      return report ? { report } : null;
    }
    if (selectedId.startsWith('sighting:')) {
      const sighting = (sightingsQuery.data ?? []).find(
        (s) => s.id === selectedId.replace('sighting:', ''),
      );
      if (!sighting) return null;
      const report = reportsMap.get(sighting.petReportId);
      return report ? { report, sighting } : null;
    }
    return null;
  }, [selectedId, reportsMap, sightingsQuery.data]);

  const handleRefresh = () => {
    reportsQuery.refetch();
    sightingsQuery.refetch();
  };

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.title}>Mapa cercano</Text>
            <Text style={styles.subtitle}>
              Ubicaciones aproximadas · Radio {radiusKm} km{IS_DEMO_MODE ? ' (DEMO)' : ''}
            </Text>
          </View>
          <Pressable onPress={handleRefresh} style={styles.refreshBtn} hitSlop={8}>
            <Ionicons name="refresh" size={20} color={colors.primaryDark} />
          </Pressable>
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
          <Text style={styles.radiusLabel}>Distancia:</Text>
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
          radiusKm={radiusKm}
        />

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
                {!selectedEntity.sighting && selectedEntity.report.distanceMeters ? (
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
  refreshBtn: {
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
