import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, LoadingCardSkeleton } from '@/components/ui/StateViews';
import {
  useMyReports,
  useSoftDeleteReport,
  useUpdateReportStatus,
} from '@/features/reports/hooks';
import { formatRelativeDate, getReportTitle, getStatusDisplay } from '@/lib/formatters';
import { colors, spacing, typography } from '@/theme/tokens';

export default function MyReportsScreen() {
  const router = useRouter();
  const myReportsQuery = useMyReports();
  const updateStatus = useUpdateReportStatus();
  const softDelete = useSoftDeleteReport();

  const reports = myReportsQuery.data ?? [];

  const handleMarkFound = (id: string, name: string) => {
    Alert.alert(
      'Marcar como encontrado',
      `"${name}" dejará de generar nuevas alertas y se mostrará como encontrado.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Confirmar', onPress: () => updateStatus.mutate({ id, status: 'reunited' }) },
      ],
    );
  };

  const handleClose = (id: string) => {
    updateStatus.mutate({ id, status: 'closed' });
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      'Eliminar reporte',
      'Se aplicará borrado lógico (deleted_at) para conservar auditoría sin mostrarlo públicamente.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => softDelete.mutate(id) },
      ],
    );
  };

  return (
    <Screen edges={['bottom']}>
      <FlatList
        data={myReportsQuery.isLoading ? [] : reports}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        renderItem={({ item }) => {
          const status = getStatusDisplay(item);
          const title = getReportTitle(item);
          return (
            <Card style={styles.card}>
              <View style={styles.topRow}>
                <Badge label={status.label} tone={status.tone} />
                <Text style={styles.date}>{formatRelativeDate(item.updatedAt)}</Text>
              </View>

              <Text style={styles.title}>{title}</Text>
              <Text style={styles.meta}>
                {item.approxArea} · {item.sightingsCount}{' '}
                {item.sightingsCount === 1 ? 'avistamiento' : 'avistamientos'}
              </Text>

              <View style={styles.actions}>
                <Button
                  title="Ver"
                  variant="outline"
                  size="sm"
                  onPress={() => router.push(`/report/${item.id}`)}
                />
                <Button
                  title="Editar"
                  variant="secondary"
                  size="sm"
                  onPress={() => router.push(`/report/${item.id}/edit`)}
                />
                {item.status !== 'reunited' && item.status !== 'closed' ? (
                  <Button
                    title="Encontrado"
                    size="sm"
                    onPress={() => handleMarkFound(item.id, title)}
                  />
                ) : null}
                {item.status === 'active' || item.status === 'monitoring' ? (
                  <Button
                    title="Cerrar"
                    variant="ghost"
                    size="sm"
                    onPress={() => handleClose(item.id)}
                  />
                ) : null}
                <Button
                  title="Eliminar"
                  variant="ghost"
                  size="sm"
                  onPress={() => handleDelete(item.id)}
                />
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          myReportsQuery.isLoading ? (
            <LoadingCardSkeleton />
          ) : (
            <EmptyState
              icon="documents-outline"
              title="No tenés reportes todavía"
              description="Cuando publiques una mascota perdida o encontrada aparecerá aquí para gestionarla."
              actionLabel="Publicar ahora"
              onAction={() => router.push('/(tabs)/publish')}
            />
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  sep: {
    height: spacing.md,
  },
  card: {
    gap: spacing.xs,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  date: {
    ...typography.small,
    fontWeight: '400',
    color: colors.textMuted,
  },
  title: {
    ...typography.h3,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
});
