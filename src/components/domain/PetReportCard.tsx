import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { resolveReportImage } from '@/data/demo/demoImages';
import {
  formatDistance,
  formatRelativeDate,
  getReportTitle,
  getSpeciesLabel,
  getStatusDisplay,
} from '@/lib/formatters';
import { colors, radii, shadows, spacing, typography } from '@/theme/tokens';
import type { PetReport } from '@/types/domain';

interface PetReportCardProps {
  report: PetReport;
  saved?: boolean;
  onPress: () => void;
  onToggleSave?: () => void;
}

export function PetReportCard({
  report,
  saved = false,
  onPress,
  onToggleSave,
}: PetReportCardProps) {
  const status = getStatusDisplay(report);
  const title = getReportTitle(report);
  const primaryPhoto = report.photos.find((p) => p.isPrimary) ?? report.photos[0];
  const imageSource = resolveReportImage(primaryPhoto?.uri);
  const distanceLabel = formatDistance(report.distanceMeters);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.imageContainer}>
        {imageSource ? (
          <Image
            source={imageSource}
            style={styles.image}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons
              name={report.species === 'cat' ? 'logo-octocat' : 'paw'}
              size={44}
              color={colors.secondary}
            />
            <Text style={styles.placeholderText}>Sin fotografía</Text>
          </View>
        )}

        <View style={styles.topOverlay}>
          <View style={styles.badgesRow}>
            <Badge label={status.label} tone={status.tone} />
            {report.isDemo ? <Badge label="DEMO" tone="demo" /> : null}
          </View>

          {onToggleSave ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Quitar de guardados' : 'Guardar publicación'}
              onPress={(e) => {
                e.stopPropagation();
                onToggleSave();
              }}
              hitSlop={10}
              style={styles.saveButton}
            >
              <Ionicons
                name={saved ? 'bookmark' : 'bookmark-outline'}
                size={19}
                color={saved ? colors.primary : colors.text}
              />
            </Pressable>
          ) : null}
        </View>

        {distanceLabel ? (
          <View style={styles.distancePill}>
            <Ionicons name="navigate" size={11} color={colors.white} />
            <Text style={styles.distanceText}>{distanceLabel}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.time}>{formatRelativeDate(report.eventAt)}</Text>
        </View>

        <Text style={styles.meta} numberOfLines={1}>
          {getSpeciesLabel(report.species)}
          {report.breed ? ` · ${report.breed}` : ''} · {report.color}
        </Text>

        <Text style={styles.description} numberOfLines={2}>
          {report.description}
        </Text>

        <View style={styles.footer}>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={15} color={colors.primary} />
            <Text style={styles.locationText} numberOfLines={1}>
              {report.approxArea}
            </Text>
          </View>

          {report.sightingsCount > 0 ? (
            <View style={styles.sightingPill}>
              <Ionicons name="eye" size={12} color={colors.sightingDark} />
              <Text style={styles.sightingText}>
                {report.sightingsCount}{' '}
                {report.sightingsCount === 1 ? 'avistamiento' : 'avistamientos'}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.card,
  },
  pressed: {
    opacity: 0.96,
    transform: [{ scale: 0.995 }],
  },
  imageContainer: {
    width: '100%',
    height: 210,
    backgroundColor: colors.surfaceMuted,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
  },
  placeholderText: {
    ...typography.small,
    color: colors.textSecondary,
  },
  topOverlay: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  saveButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  distancePill: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(38, 51, 44, 0.78)',
  },
  distanceText: {
    ...typography.small,
    color: colors.white,
    fontSize: 11.5,
  },
  body: {
    padding: spacing.md,
    gap: 6,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  title: {
    flex: 1,
    ...typography.h2,
    color: colors.text,
  },
  time: {
    ...typography.small,
    fontWeight: '500',
    color: colors.textMuted,
  },
  meta: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
  },
  footer: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  locationRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    flex: 1,
    ...typography.caption,
    color: colors.textSecondary,
  },
  sightingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.sightingSoft,
    paddingHorizontal: spacing.xs + 1,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  sightingText: {
    ...typography.small,
    fontSize: 11.5,
    color: colors.sightingDark,
  },
});
