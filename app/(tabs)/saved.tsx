import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { PetReportCard } from '@/components/domain/PetReportCard';
import { Screen } from '@/components/layout/Screen';
import { EmptyState, LoadingCardSkeleton } from '@/components/ui/StateViews';
import { useReportsList, useSavedIds, useToggleSaved } from '@/features/reports/hooks';
import { colors, spacing, typography } from '@/theme/tokens';

export default function SavedScreen() {
  const router = useRouter();
  const reportsQuery = useReportsList('all');
  const savedQuery = useSavedIds();
  const toggleSaved = useToggleSaved();

  const savedReports = useMemo(() => {
    const ids = new Set(savedQuery.data ?? []);
    return (reportsQuery.data ?? []).filter((r) => ids.has(r.id));
  }, [reportsQuery.data, savedQuery.data]);

  return (
    <Screen>
      <FlatList
        data={reportsQuery.isLoading ? [] : savedReports}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>Guardados</Text>
            <Text style={styles.subtitle}>
              Publicaciones que marcaste para seguir de cerca.
            </Text>
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        renderItem={({ item }) => (
          <PetReportCard
            report={item}
            saved
            onPress={() => router.push(`/report/${item.id}`)}
            onToggleSave={() => toggleSaved.mutate(item.id)}
          />
        )}
        ListEmptyComponent={
          reportsQuery.isLoading ? (
            <LoadingCardSkeleton />
          ) : (
            <EmptyState
              icon="bookmark-outline"
              title="Todavía no guardaste reportes"
              description="Tocá el ícono de marcador en cualquier publicación del muro para tenerla siempre a mano."
              actionLabel="Explorar el muro"
              onAction={() => router.push('/(tabs)')}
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
  header: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: 2,
  },
  title: {
    ...typography.h1,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  sep: {
    height: spacing.md,
  },
});
