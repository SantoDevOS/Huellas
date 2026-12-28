import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, shadows, spacing, typography } from '@/theme/tokens';

interface EmergencyButtonProps {
  onPress: () => void;
}

export function EmergencyButton({ onPress }: EmergencyButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Perdí a mi mascota. Iniciar reporte de emergencia"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <View style={styles.iconWrap}>
        <Ionicons name="megaphone" size={24} color={colors.emergency} />
      </View>
      <View style={styles.textWrap}>
        <Text style={styles.title}>¡PERDÍ A MI MASCOTA!</Text>
        <Text style={styles.subtitle}>Publicá en menos de 1 minuto y alertá vecinos cercanos</Text>
      </View>
      <Ionicons name="chevron-forward" size={22} color="rgba(255,255,255,0.9)" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.emergency,
    borderRadius: radii.xl,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.md,
    ...shadows.emergency,
  },
  pressed: {
    backgroundColor: colors.emergencyDark,
    transform: [{ scale: 0.99 }],
  },
  iconWrap: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 17,
    lineHeight: 21,
    fontWeight: '900',
    letterSpacing: 0.3,
    color: colors.white,
  },
  subtitle: {
    ...typography.small,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.9)',
  },
});
