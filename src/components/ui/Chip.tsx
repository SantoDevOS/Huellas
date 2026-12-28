import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radii, spacing, typography } from '@/theme/tokens';

interface ChipProps {
  label: string;
  selected?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'default' | 'emergency' | 'sighting';
  onPress: () => void;
}

export function Chip({
  label,
  selected = false,
  icon,
  tone = 'default',
  onPress,
}: ChipProps) {
  const activeBg =
    tone === 'emergency'
      ? colors.emergency
      : tone === 'sighting'
        ? colors.sighting
        : colors.primary;

  const activeText = tone === 'sighting' ? colors.text : colors.white;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && { backgroundColor: activeBg, borderColor: activeBg },
        pressed && styles.pressed,
      ]}
    >
      {icon ? (
        <Ionicons
          name={icon}
          size={15}
          color={selected ? activeText : colors.textSecondary}
        />
      ) : null}
      <Text style={[styles.label, selected && { color: activeText }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  pressed: {
    opacity: 0.85,
  },
});
