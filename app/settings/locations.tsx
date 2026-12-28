import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { InteractiveMap } from '@/components/domain/InteractiveMap';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import {
  DemoBanner,
  EmptyState,
  LoadingCardSkeleton,
  PermissionNotice,
} from '@/components/ui/StateViews';
import { TextField } from '@/components/ui/TextField';
import { ALERT_RADII, DEFAULT_MAP_CENTER } from '@/constants/config';
import {
  useDeleteUserLocation,
  useSaveUserLocation,
  useUserLocations,
} from '@/features/reports/hooks';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import type { AlertRadiusKm, Coordinates } from '@/types/domain';

export default function LocationsSettingsScreen() {
  const locationsQuery = useUserLocations();
  const saveLocation = useSaveUserLocation();
  const deleteLocation = useDeleteUserLocation();

  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [radiusKm, setRadiusKm] = useState<AlertRadiusKm>(1);
  const [speciesDog, setSpeciesDog] = useState(true);
  const [speciesCat, setSpeciesCat] = useState(true);
  const [speciesOther, setSpeciesOther] = useState(false);
  const [coord, setCoord] = useState<Coordinates>({
    latitude: DEFAULT_MAP_CENTER.latitude,
    longitude: DEFAULT_MAP_CENTER.longitude,
  });

  const locations = locationsQuery.data ?? [];

  const handleAddZone = async () => {
    if (!label.trim()) {
      Alert.alert('Poné un nombre', 'Ej: Casa, Trabajo o Parque cercano.');
      return;
    }

    await saveLocation.mutateAsync({
      source: 'manual_zone',
      label: label.trim(),
      location: coord,
      radiusKm,
      speciesDog,
      speciesCat,
      speciesOther,
      isActive: true,
    });

    setLabel('');
    setAdding(false);
  };

  const handleDelete = (id: string, zoneLabel: string) => {
    Alert.alert('Eliminar zona', `¿Querés eliminar "${zoneLabel}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => deleteLocation.mutate(id) },
    ]);
  };

  return (
    <Screen scroll padded edges={['bottom']} keyboardAware>
      <View style={styles.container}>
        <DemoBanner compact />

        <PermissionNotice
          icon="shield-checkmark-outline"
          title="No rastreamos tu ubicación en segundo plano"
          description="Podés configurar zonas fijas de interés (cada una con su radio y especies). En Fase 4 activaremos también la actualización opcional por GPS en primer plano."
        />

        {locationsQuery.isLoading ? (
          <LoadingCardSkeleton />
        ) : locations.length === 0 ? (
          <EmptyState
            icon="location-outline"
            title="Sin zonas guardadas"
            description="Agregá al menos una zona para recibir alertas cuando se pierda una mascota cerca."
          />
        ) : (
          locations.map((loc) => (
            <Card key={loc.id} style={styles.zoneCard}>
              <View style={styles.zoneHeader}>
                <View style={styles.zoneTitleRow}>
                  <Ionicons name="location" size={20} color={colors.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.zoneName}>{loc.label}</Text>
                    <Text style={styles.zoneMeta}>
                      Radio: {loc.radiusKm} km ·{' '}
                      {[
                        loc.speciesDog ? 'Perros' : null,
                        loc.speciesCat ? 'Gatos' : null,
                        loc.speciesOther ? 'Otros' : null,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'Ninguna especie'}
                    </Text>
                  </View>
                </View>

                <Switch
                  value={loc.isActive}
                  onValueChange={(v) =>
                    saveLocation.mutate({
                      id: loc.id,
                      source: loc.source,
                      label: loc.label,
                      location: loc.location,
                      radiusKm: loc.radiusKm,
                      speciesDog: loc.speciesDog,
                      speciesCat: loc.speciesCat,
                      speciesOther: loc.speciesOther,
                      isActive: v,
                    })
                  }
                  trackColor={{ false: colors.borderStrong, true: colors.secondary }}
                  thumbColor={loc.isActive ? colors.primary : colors.white}
                />
              </View>

              <View style={styles.zoneRadiusRow}>
                {ALERT_RADII.map((km) => (
                  <Pressable
                    key={km}
                    onPress={() =>
                      saveLocation.mutate({
                        id: loc.id,
                        source: loc.source,
                        label: loc.label,
                        location: loc.location,
                        radiusKm: km,
                        speciesDog: loc.speciesDog,
                        speciesCat: loc.speciesCat,
                        speciesOther: loc.speciesOther,
                        isActive: loc.isActive,
                      })
                    }
                    style={[styles.miniPill, loc.radiusKm === km && styles.miniPillActive]}
                  >
                    <Text
                      style={[styles.miniPillText, loc.radiusKm === km && styles.miniPillTextActive]}
                    >
                      {km} km
                    </Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => handleDelete(loc.id, loc.label)}
                  style={styles.deleteBtn}
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.emergency} />
                </Pressable>
              </View>
            </Card>
          ))
        )}

        {adding ? (
          <Card style={styles.addCard}>
            <Text style={styles.addTitle}>Nueva zona de interés</Text>
            <TextField
              label="Nombre de la zona"
              placeholder="Ej: Casa, Facultad, Plaza"
              value={label}
              onChangeText={setLabel}
            />

            <View style={styles.mapBox}>
              <InteractiveMap
                center={coord}
                pickerMode
                pickedCoordinate={coord}
                onPickCoordinate={setCoord}
                radiusKm={radiusKm}
                height={190}
              />
            </View>

            <Text style={styles.subLabel}>Radio de alerta</Text>
            <View style={styles.chips}>
              {ALERT_RADII.map((km) => (
                <Chip
                  key={km}
                  label={`${km} km`}
                  selected={radiusKm === km}
                  onPress={() => setRadiusKm(km)}
                />
              ))}
            </View>

            <Text style={styles.subLabel}>Especies a alertar en esta zona</Text>
            <View style={styles.chips}>
              <Chip
                label="Perros"
                selected={speciesDog}
                onPress={() => setSpeciesDog((v) => !v)}
              />
              <Chip
                label="Gatos"
                selected={speciesCat}
                onPress={() => setSpeciesCat((v) => !v)}
              />
              <Chip
                label="Otros"
                selected={speciesOther}
                onPress={() => setSpeciesOther((v) => !v)}
              />
            </View>

            <View style={styles.actions}>
              <Button
                title="Cancelar"
                variant="outline"
                onPress={() => setAdding(false)}
                style={styles.flex}
              />
              <Button
                title="Guardar zona"
                loading={saveLocation.isPending}
                onPress={handleAddZone}
                style={styles.flex}
              />
            </View>
          </Card>
        ) : (
          <Button
            title="Agregar zona de interés"
            icon="add-circle-outline"
            fullWidth
            onPress={() => setAdding(true)}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xs,
    gap: spacing.md,
  },
  zoneCard: {
    gap: spacing.sm,
  },
  zoneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  zoneTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  zoneName: {
    ...typography.h3,
    color: colors.text,
  },
  zoneMeta: {
    ...typography.small,
    fontWeight: '400',
    color: colors.textMuted,
  },
  zoneRadiusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceMuted,
  },
  miniPillActive: {
    backgroundColor: colors.primary,
  },
  miniPillText: {
    ...typography.small,
    color: colors.textSecondary,
  },
  miniPillTextActive: {
    color: colors.white,
  },
  deleteBtn: {
    marginLeft: 'auto',
    padding: 4,
  },
  addCard: {
    gap: spacing.sm,
  },
  addTitle: {
    ...typography.h3,
    color: colors.text,
  },
  subLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text,
  },
  mapBox: {
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  flex: {
    flex: 1,
  },
});
