import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/ui/Badge';
import { formatRelativeDate, getReportTitle } from '@/lib/formatters';
import { colors, radii, shadows, spacing, typography } from '@/theme/tokens';
import type { PetReport, Sighting } from '@/types/domain';

interface SightingCardProps {
  sighting: Sighting;
  relatedReport?: PetReport;
  onPress?: () => void;
}

export function SightingCard({ sighting, relatedReport, onPress }: SightingCardProps) {
  return (
    <Pressable
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && onPress && styles.pressed]}
    >
      <View style={styles.header}>
        <View style={styles.badges}>
          <Badge label="Avistamiento" tone="sighting" icon="eye" />
          {sighting.isDemo ? <Badge label="DEMO" tone="demo" /> : null}
        </View>
        <Text style={styles.time}>{formatRelativeDate(sighting.sightedAt)}</Text>
      </View>

      {relatedReport ? (
        <Text style={styles.relatedTitle}>
          Posible avistamiento de{' '}
          <Text style={styles.relatedName}>{getReportTitle(relatedReport)}</Text>
        </Text>
      ) : null}

      <Text style={styles.description}>{sighting.description}</Text>

      {sighting.observations ? (
        <Text style={styles.observations}>Nota: {sighting.observations}</Text>
      ) : null}

      {sighting.photoUri ? (
        <Image source={{ uri: sighting.photoUri }} style={styles.photo} contentFit="cover" />
      ) : null}

      <View style={styles.footer}>
        <View style={styles.locationRow}>
          <Ionicons name="location" size={14} color={colors.sightingDark} />
          <Text style={styles.location} numberOfLines={1}>
            {sighting.approxArea}
          </Text>
        </View>
        <Text style={styles.reporter}>{sighting.reporterName}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#EAD8A0',
    borderLeftWidth: 4,
    borderLeftColor: colors.sighting,
    padding: spacing.md,
    gap: spacing.xs,
    ...shadows.card,
  },
  pressed: {
    opacity: 0.94,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  badges: {
    flexDirection: 'row',
    gap: 6,
  },
  time: {
    ...typography.small,
    fontWeight: '500',
    color: colors.textMuted,
  },
  relatedTitle: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  relatedName: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  description: {
    ...typography.body,
    color: colors.textSecondary,
  },
  observations: {
    ...typography.caption,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  photo: {
    width: '100%',
    height: 150,
    borderRadius: radii.sm,
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: 4,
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
  location: {
    flex: 1,
    ...typography.caption,
    color: colors.textSecondary,
  },
  reporter: {
    ...typography.small,
    color: colors.textMuted,
    fontWeight: '500',
  },
});
