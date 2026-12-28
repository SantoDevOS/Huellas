import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import type { z } from 'zod';

import { LocationPickerField } from '@/components/domain/LocationPickerField';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { DemoBanner } from '@/components/ui/StateViews';
import { TextField } from '@/components/ui/TextField';
import { DEFAULT_MAP_CENTER } from '@/constants/config';
import { useAuth } from '@/features/auth/AuthContext';
import { useCreateSighting, useReportDetail } from '@/features/reports/hooks';
import { getReportTitle } from '@/lib/formatters';
import { sightingSchema } from '@/lib/validation';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import type { Coordinates } from '@/types/domain';

type SightingForm = z.infer<typeof sightingSchema>;

export default function NewSightingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const reportQuery = useReportDetail(id ?? '');
  const createSighting = useCreateSighting();

  const [location, setLocation] = useState<Coordinates>(
    reportQuery.data?.publicLocation ?? DEFAULT_MAP_CENTER,
  );
  const [photoUri, setPhotoUri] = useState<string | undefined>();

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SightingForm>({
    resolver: zodResolver(sightingSchema),
    defaultValues: { approxArea: '', description: '', observations: '' },
  });

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso necesario', 'Permití acceder a la galería para adjuntar una foto.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setPhotoUri(res.assets[0].uri);
    }
  };

  const onSubmit = async (data: SightingForm) => {
    if (!id) return;
    if (!user) {
      router.push('/(auth)/login');
      return;
    }

    await createSighting.mutateAsync({
      petReportId: id,
      location,
      approxArea: data.approxArea,
      sightedAt: new Date().toISOString(),
      description: data.description,
      observations: data.observations,
      photoUri,
    });

    Alert.alert(
      '¡Avistamiento registrado (DEMO)!',
      'Se sumó al reporte y al mapa. En la Fase 5 notificará automáticamente al responsable.',
      [{ text: 'Volver al reporte', onPress: () => router.back() }],
    );
  };

  return (
    <Screen scroll padded edges={['bottom']} keyboardAware>
      <View style={styles.container}>
        <DemoBanner compact />

        {reportQuery.data ? (
          <Text style={styles.subtitle}>
            Asociado a <Text style={styles.bold}>{getReportTitle(reportQuery.data)}</Text>
          </Text>
        ) : null}

        <LocationPickerField
          value={location}
          onChange={(coord, suggestedArea) => {
            setLocation(coord);
            if (suggestedArea) {
              setValue('approxArea', suggestedArea, { shouldValidate: true });
            }
          }}
          height={210}
        />

        <Controller
          control={control}
          name="approxArea"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Lugar aproximado"
              required
              leftIcon="location-outline"
              placeholder="Ej: Esquina de Gorriti y Armenia"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.approxArea?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="description"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="¿Qué viste?"
              required
              multiline
              placeholder="Color, si tenía collar, hacia qué dirección iba..."
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.description?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="observations"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Observaciones adicionales (opcional)"
              multiline
              placeholder="Estaba asustado, parecía cansado, etc."
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.observations?.message}
            />
          )}
        />

        <Pressable onPress={pickPhoto} style={styles.photoBtn}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoPreview} contentFit="cover" />
          ) : (
            <View style={styles.photoEmpty}>
              <Ionicons name="camera-outline" size={22} color={colors.primary} />
              <Text style={styles.photoText}>Adjuntar fotografía (opcional)</Text>
            </View>
          )}
        </Pressable>

        <Button
          title="Enviar avistamiento"
          size="lg"
          fullWidth
          loading={isSubmitting || createSighting.isPending}
          onPress={() => handleSubmit(onSubmit)()}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xs,
    gap: spacing.md,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  bold: {
    fontWeight: '800',
    color: colors.primaryDark,
  },
  mapBox: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  photoBtn: {
    minHeight: 74,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.secondary,
    backgroundColor: colors.primarySoft,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  photoPreview: {
    width: '100%',
    height: 160,
  },
  photoEmpty: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  photoText: {
    ...typography.bodyMedium,
    color: colors.primaryDark,
  },
});
