import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { IS_DEMO_MODE } from '@/constants/config';
import { colors, radii, spacing, typography } from '@/theme/tokens';

import { Button } from './Button';

interface EmptyStateProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon = 'paw-outline',
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={30} color={colors.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} size="sm" style={styles.cta} />
      ) : null}
    </View>
  );
}

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Algo no salió como esperábamos',
  message = 'Revisá tu conexión e intentá nuevamente.',
  onRetry,
}: ErrorStateProps) {
  return (
    <View style={styles.container}>
      <View style={[styles.iconCircle, styles.errorCircle]}>
        <Ionicons name="alert-circle-outline" size={30} color={colors.emergency} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{message}</Text>
      {onRetry ? (
        <Button
          title="Reintentar"
          onPress={onRetry}
          variant="outline"
          size="sm"
          icon="refresh"
          style={styles.cta}
        />
      ) : null}
    </View>
  );
}

export function LoadingCardSkeleton() {
  return (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonImage} />
      <View style={styles.skeletonBody}>
        <View style={[styles.skeletonLine, { width: '55%', height: 18 }]} />
        <View style={[styles.skeletonLine, { width: '80%' }]} />
        <View style={[styles.skeletonLine, { width: '40%' }]} />
      </View>
    </View>
  );
}

export function DemoBanner({ compact = false }: { compact?: boolean }) {
  if (!IS_DEMO_MODE) return null;
  return (
    <View style={[styles.demoBanner, compact && styles.demoBannerCompact]}>
      <Ionicons name="flask-outline" size={14} color={colors.sightingDark} />
      <Text style={styles.demoText}>
        {compact
          ? 'Modo DEMO · Datos de ejemplo'
          : 'Modo DEMO activo · Los reportes y contactos mostrados son ficticios hasta conectar Supabase en la Fase 3.'}
      </Text>
    </View>
  );
}

interface PermissionNoticeProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function PermissionNotice({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: PermissionNoticeProps) {
  return (
    <View style={styles.permissionBox}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <View style={styles.permissionContent}>
        <Text style={styles.permissionTitle}>{title}</Text>
        <Text style={styles.permissionDesc}>{description}</Text>
        {actionLabel && onAction ? (
          <Button
            title={actionLabel}
            onPress={onAction}
            size="sm"
            variant="secondary"
            style={styles.permissionCta}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
    gap: spacing.xs,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  errorCircle: {
    backgroundColor: colors.emergencySoft,
  },
  title: {
    ...typography.h3,
    color: colors.text,
    textAlign: 'center',
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  cta: {
    marginTop: spacing.sm,
  },
  skeletonCard: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  skeletonImage: {
    height: 190,
    backgroundColor: colors.surfaceMuted,
  },
  skeletonBody: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  skeletonLine: {
    height: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.sightingSoft,
    borderWidth: 1,
    borderColor: '#EAD495',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  demoBannerCompact: {
    paddingVertical: 5,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  demoText: {
    flex: 1,
    ...typography.small,
    color: colors.sightingDark,
    fontWeight: '600',
  },
  permissionBox: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: '#CFE0D5',
  },
  permissionContent: {
    flex: 1,
    gap: 4,
  },
  permissionTitle: {
    ...typography.bodyMedium,
    color: colors.primaryDark,
  },
  permissionDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '400',
  },
  permissionCta: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    backgroundColor: colors.white,
  },
});
