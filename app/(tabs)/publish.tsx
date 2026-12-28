import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Card } from '@/components/ui/Card';
import { colors, radii, shadows, spacing, typography } from '@/theme/tokens';

export default function PublishScreen() {
  const router = useRouter();

  return (
    <Screen scroll padded>
      <View style={styles.container}>
        <Text style={styles.title}>¿Qué necesitás publicar?</Text>
        <Text style={styles.subtitle}>
          Elegí una opción para completar el formulario guiado. No te preocupes si te falta algún dato: podés guardarlo como borrador.
        </Text>

        <Pressable
          onPress={() => router.push('/report/new-lost')}
          style={({ pressed }) => [styles.optionEmergency, pressed && styles.pressed]}
        >
          <View style={styles.emergencyIcon}>
            <Ionicons name="megaphone" size={26} color={colors.emergency} />
          </View>
          <View style={styles.optionText}>
            <Text style={styles.emergencyTitle}>¡Perdí a mi mascota!</Text>
            <Text style={styles.emergencyDesc}>
              Publicación rápida con alerta a vecinos dentro de tu zona.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color={colors.white} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/report/new-found')}
          style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}
        >
          <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="checkmark-circle" size={26} color={colors.primary} />
          </View>
          <View style={styles.optionText}>
            <Text style={styles.optionTitle}>Encontré una mascota</Text>
            <Text style={styles.optionDesc}>
              Publicá una foto y la zona aproximada para ayudar a encontrar a su familia.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/(tabs)')}
          style={({ pressed }) => [styles.optionCard, pressed && styles.pressed]}
        >
          <View style={[styles.iconWrap, { backgroundColor: colors.sightingSoft }]}>
            <Ionicons name="eye" size={26} color={colors.sightingDark} />
          </View>
          <View style={styles.optionText}>
            <Text style={styles.optionTitle}>Informar un avistamiento</Text>
            <Text style={styles.optionDesc}>
              Abrí el reporte de la mascota perdida en el muro o el mapa y tocá &ldquo;Reportar avistamiento&rdquo;.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>

        <Card muted style={styles.tipCard}>
          <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
          <View style={styles.tipBody}>
            <Text style={styles.tipTitle}>Tu privacidad está protegida</Text>
            <Text style={styles.tipDesc}>
              Nunca mostramos tu domicilio exacto ni tu teléfono abierto en el muro. Solo se comparte una ubicación aproximada fija.
            </Text>
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  title: {
    ...typography.h1,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  optionEmergency: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.emergency,
    borderRadius: radii.xl,
    padding: spacing.md,
    marginTop: spacing.xs,
    ...shadows.emergency,
  },
  emergencyIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyTitle: {
    ...typography.h3,
    color: colors.white,
    fontWeight: '800',
  },
  emergencyDesc: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.92)',
    fontWeight: '500',
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  iconWrap: {
    width: 50,
    height: 50,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionTitle: {
    ...typography.h3,
    color: colors.text,
  },
  optionDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '400',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  tipCard: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  tipBody: {
    flex: 1,
    gap: 2,
  },
  tipTitle: {
    ...typography.bodyMedium,
    color: colors.primaryDark,
  },
  tipDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '400',
  },
});
