import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { EmergencyButton } from '@/components/domain/EmergencyButton';
import { PetReportCard } from '@/components/domain/PetReportCard';
import { SightingCard } from '@/components/domain/SightingCard';
import { Screen } from '@/components/layout/Screen';
import { Chip } from '@/components/ui/Chip';
import {
  DemoBanner,
  EmptyState,
  ErrorState,
  LoadingCardSkeleton,
} from '@/components/ui/StateViews';
import {
  useAllSightings,
  useNearbyReports,
  useReportsList,
  useSavedIds,
  useToggleSaved,
  useUserLocations,
} from '@/features/reports/hooks';
import { IS_DEMO_MODE } from '@/constants/config';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import type { FeedFilterCategory, FeedItem, PetReport } from '@/types/domain';

const FILTERS: {
  key: FeedFilterCategory;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: 'default' | 'emergency' | 'sighting';
}[] = [
  { key: 'all', label: 'Todos', icon: 'apps-outline' },
  { key: 'lost', label: 'Perdidos', icon: 'alert-circle-outline', tone: 'emergency' },
  { key: 'found', label: 'Encontrados', icon: 'checkmark-circle-outline' },
  { key: 'sightings', label: 'Avistamientos', icon: 'eye-outline', tone: 'sighting' },
  { key: 'dog', label: 'Perros', icon: 'paw-outline' },
  { key: 'cat', label: 'Gatos', icon: 'logo-octocat' },
  { key: 'other', label: 'Otros', icon: 'leaf-outline' },
];

export default function HomeScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<FeedFilterCategory>('all');

  const reportsQuery = useReportsList(filter === 'sightings' ? 'all' : filter);
  const allReportsQuery = useReportsList('all');
  const sightingsQuery = useAllSightings();
  const savedQuery = useSavedIds();
  const toggleSaved = useToggleSaved();
  const locationsQuery = useUserLocations();

  const activeZone = useMemo(
    () => (locationsQuery.data ?? []).find((z) => z.isActive) ?? null,
    [locationsQuery.data],
  );
  const nearbyDistQuery = useNearbyReports(activeZone?.location ?? null, 50, 'all');

  const distanceMap = useMemo(() => {
    const map = new Map<string, number>();
    (nearbyDistQuery.data ?? []).forEach((r) => {
      if (r.distanceMeters !== undefined) map.set(r.id, r.distanceMeters);
    });
    return map;
  }, [nearbyDistQuery.data]);

  const isLoading =
    filter === 'sightings'
      ? sightingsQuery.isLoading || allReportsQuery.isLoading
      : reportsQuery.isLoading;

  const isError =
    filter === 'sightings' ? sightingsQuery.isError : reportsQuery.isError;

  const isRefreshing =
    reportsQuery.isRefetching || sightingsQuery.isRefetching;

  const onRefresh = () => {
    reportsQuery.refetch();
    allReportsQuery.refetch();
    sightingsQuery.refetch();
  };

  const reportsMap = useMemo(() => {
    const map = new Map<string, PetReport>();
    (allReportsQuery.data ?? []).forEach((r) => map.set(r.id, r));
    return map;
  }, [allReportsQuery.data]);

  const feedItems: FeedItem[] = useMemo(() => {
    if (filter === 'sightings') {
      return (sightingsQuery.data ?? [])
        .map((s) => {
          const related = reportsMap.get(s.petReportId);
          if (!related) return null;
          return {
            id: `s-${s.id}`,
            kind: 'sighting' as const,
            report: related,
            sighting: s,
            sortDate: s.sightedAt,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }

    const reportItems: FeedItem[] = (reportsQuery.data ?? []).map((r) => ({
      id: `r-${r.id}`,
      kind: 'report',
      report: {
        ...r,
        distanceMeters: r.distanceMeters ?? distanceMap.get(r.id),
      },
      sortDate: r.createdAt,
    }));

    return reportItems;
  }, [filter, reportsQuery.data, sightingsQuery.data, reportsMap, distanceMap]);

  const lostActiveCount = useMemo(
    () =>
      (allReportsQuery.data ?? []).filter(
        (r) => r.reportType === 'lost' && r.status !== 'reunited' && r.status !== 'closed',
      ).length,
    [allReportsQuery.data],
  );

  const renderHeader = () => (
    <View style={styles.headerBlock}>
      <View style={styles.topRow}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Ionicons name="paw" size={20} color={colors.white} />
          </View>
          <View>
            <Text style={styles.brandName}>Huellas</Text>
            <Text style={styles.brandSub}>
              {IS_DEMO_MODE
                ? 'Palermo y alrededores · Zona DEMO'
                : activeZone
                  ? `Cerca de ${activeZone.label}`
                  : 'Red comunitaria de búsqueda'}
            </Text>
          </View>
        </View>

        <View style={styles.alertCounter}>
          <View style={styles.dot} />
          <Text style={styles.alertCounterText}>{lostActiveCount} activos</Text>
        </View>
      </View>

      <DemoBanner compact />

      <EmergencyButton onPress={() => router.push('/report/new-lost')} />

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Muro comunitario</Text>
        <Text style={styles.sectionHint}>
          {feedItems.length}{' '}
          {feedItems.length === 1 ? 'publicación' : 'publicaciones'}
        </Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filtersRow}
      >
        {FILTERS.map((item) => (
          <Chip
            key={item.key}
            label={item.label}
            icon={item.icon}
            tone={item.tone}
            selected={filter === item.key}
            onPress={() => setFilter(item.key)}
          />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <Screen>
      <FlatList
        data={isLoading || isError ? [] : feedItems}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        renderItem={({ item }) =>
          item.kind === 'sighting' && item.sighting ? (
            <SightingCard
              sighting={item.sighting}
              relatedReport={item.report}
              onPress={() => router.push(`/report/${item.report.id}`)}
            />
          ) : (
            <PetReportCard
              report={item.report}
              saved={(savedQuery.data ?? []).includes(item.report.id)}
              onPress={() => router.push(`/report/${item.report.id}`)}
              onToggleSave={() => toggleSaved.mutate(item.report.id)}
            />
          )
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.loadingWrap}>
              <LoadingCardSkeleton />
              <LoadingCardSkeleton />
            </View>
          ) : isError ? (
            <ErrorState onRetry={onRefresh} />
          ) : (
            <EmptyState
              icon="search-outline"
              title="No hay reportes en esta categoría"
              description="Probá otro filtro para ver publicaciones cercanas o reportá un nuevo caso."
              actionLabel="Ver todos"
              onAction={() => setFilter('all')}
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
  },
  headerBlock: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flex: 1,
  },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    ...typography.h2,
    color: colors.text,
    lineHeight: 22,
  },
  brandSub: {
    ...typography.small,
    fontWeight: '500',
    color: colors.textMuted,
  },
  alertCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.emergencySoft,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.emergency,
  },
  alertCounterText: {
    ...typography.small,
    color: colors.emergencyDark,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text,
  },
  sectionHint: {
    ...typography.small,
    fontWeight: '500',
    color: colors.textMuted,
  },
  filtersRow: {
    gap: spacing.xs,
    paddingRight: spacing.md,
  },
  separator: {
    height: spacing.md,
  },
  loadingWrap: {
    gap: spacing.md,
  },
});
