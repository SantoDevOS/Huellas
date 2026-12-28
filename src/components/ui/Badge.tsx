import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme/tokens';

export type BadgeTone =
  | 'lost'
  | 'found'
  | 'monitoring'
  | 'reunited'
  | 'closed'
  | 'sighting'
  | 'demo';

interface BadgeProps {
  label: string;
  tone: BadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
}

const toneStyles: Record<
  BadgeTone,
  { bg: string; fg: string; border?: string }
> = {
  lost: { bg: colors.emergency, fg: colors.white },
  found: { bg: colors.primary, fg: colors.white },
  reunited: { bg: colors.foundSoft, fg: colors.primaryDark, border: colors.secondary },
  monitoring: { bg: colors.infoSoft, fg: colors.info },
  closed: { bg: colors.surfaceMuted, fg: colors.textSecondary },
  sighting: { bg: colors.sightingSoft, fg: colors.sightingDark, border: colors.sighting },
  demo: { bg: colors.surfaceMuted, fg: colors.textSecondary, border: colors.borderStrong },
};

export function Badge({ label, tone, icon }: BadgeProps) {
  const palette = toneStyles[tone];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border ?? 'transparent',
          borderWidth: palette.border ? 1 : 0,
        },
      ]}
    >
      {icon ? <Ionicons name={icon} size={11} color={palette.fg} /> : null}
      <Text style={[styles.label, { color: palette.fg }]}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 4,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  label: {
    ...typography.badge,
  },
});
