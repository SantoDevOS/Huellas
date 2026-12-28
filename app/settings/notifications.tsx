import { useRouter } from 'expo-router';
import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { DemoBanner, LoadingCardSkeleton, PermissionNotice } from '@/components/ui/StateViews';
import { ALERT_RADII, IS_DEMO_MODE } from '@/constants/config';
import { useNotificationPrefs, useUpdateNotificationPrefs } from '@/features/reports/hooks';
import { colors, spacing, typography } from '@/theme/tokens';

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const prefsQuery = useNotificationPrefs();
  const updatePrefs = useUpdateNotificationPrefs();

  const prefs = prefsQuery.data;

  if (prefsQuery.isLoading || !prefs) {
    return (
      <Screen scroll padded edges={['bottom']}>
        <LoadingCardSkeleton />
      </Screen>
    );
  }

  return (
    <Screen scroll padded edges={['bottom']}>
      <View style={styles.container}>
        <DemoBanner />

        <PermissionNotice
          icon="notifications-outline"
          title="Notificaciones push reales en Fase 5"
          description={
            IS_DEMO_MODE
              ? 'Aquí definís tus preferencias por defecto (se guardan localmente en DEMO). En la Fase 5 se conectarán con Expo Notifications + Supabase Edge Functions.'
              : 'Tus preferencias ya se guardan en Supabase. En la Fase 5 conectaremos el envío real mediante Expo Notifications + Edge Functions.'
          }
        />

        <Card style={styles.card}>
          <ToggleRow
            title="Activar alertas geolocalizadas"
            description="Interruptor maestro para recibir avisos de mascotas perdidas cerca."
            value={prefs.alertsEnabled}
            onChange={(v) => updatePrefs.mutate({ alertsEnabled: v })}
          />
          <View style={styles.divider} />
          <ToggleRow
            title="Avisos de avistamientos"
            description="Recibí una alerta cuando alguien vea una mascota que reportaste."
            value={prefs.sightingAlerts}
            onChange={(v) => updatePrefs.mutate({ sightingAlerts: v })}
          />
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Radio predeterminado</Text>
          <Text style={styles.sectionDesc}>
            Cada zona de interés guardada puede sobreescribir este radio.
          </Text>
          <View style={styles.chips}>
            {ALERT_RADII.map((km) => (
              <Chip
                key={km}
                label={`${km} km`}
                selected={prefs.defaultRadiusKm === km}
                onPress={() => updatePrefs.mutate({ defaultRadiusKm: km })}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Especies predeterminadas</Text>
          <ToggleRow
            title="Perros"
            value={prefs.defaultSpeciesDog}
            onChange={(v) => updatePrefs.mutate({ defaultSpeciesDog: v })}
          />
          <View style={styles.divider} />
          <ToggleRow
            title="Gatos"
            value={prefs.defaultSpeciesCat}
            onChange={(v) => updatePrefs.mutate({ defaultSpeciesCat: v })}
          />
          <View style={styles.divider} />
          <ToggleRow
            title="Otros animales"
            value={prefs.defaultSpeciesOther}
            onChange={(v) => updatePrefs.mutate({ defaultSpeciesOther: v })}
          />
        </Card>

        <Button
          title="Configurar mis zonas de interés"
          variant="outline"
          icon="location-outline"
          fullWidth
          onPress={() => router.push('/settings/locations')}
        />
      </View>
    </Screen>
  );
}

function ToggleRow({
  title,
  description,
  value,
  onChange,
}: {
  title: string;
  description?: string;
  value: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <View style={styles.toggleText}>
        <Text style={styles.toggleTitle}>{title}</Text>
        {description ? <Text style={styles.toggleDesc}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.borderStrong, true: colors.secondary }}
        thumbColor={value ? colors.primary : colors.white}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xs,
    gap: spacing.md,
  },
  card: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
  },
  sectionDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '400',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  toggleText: {
    flex: 1,
    gap: 2,
  },
  toggleTitle: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  toggleDesc: {
    ...typography.small,
    fontWeight: '400',
    color: colors.textMuted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.surfaceMuted,
  },
});
