import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { LocationPickerField } from '@/components/domain/LocationPickerField';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { DemoBanner } from '@/components/ui/StateViews';
import { TextField } from '@/components/ui/TextField';
import {
  DEFAULT_MAP_CENTER,
  IS_DEMO_MODE,
  PET_SEX_OPTIONS,
  PET_SIZE_OPTIONS,
  SPECIES_OPTIONS,
} from '@/constants/config';
import { useAuth } from '@/features/auth/AuthContext';
import { useCreateReport } from '@/features/reports/hooks';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import type { Coordinates, PetSex, PetSize, Species } from '@/types/domain';

export default function NewFoundReportScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const createReport = useCreateReport();

  const [species, setSpecies] = useState<Species>('dog');
  const [size, setSize] = useState<PetSize>('medium');
  const [sex, setSex] = useState<PetSex>('unknown');
  const [color, setColor] = useState('');
  const [approxArea, setApproxArea] = useState('');
  const [description, setDescription] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [location, setLocation] = useState<Coordinates>({
    latitude: DEFAULT_MAP_CENTER.latitude,
    longitude: DEFAULT_MAP_CENTER.longitude,
  });
  const [contactPhone, setContactPhone] = useState(user?.defaultWhatsapp ?? '');

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permiso necesario', 'Permití acceder a tu galería para subir una foto.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
      allowsEditing: true,
      aspect: [4, 3],
    });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setPhotoUri(res.assets[0].uri);
    }
  };

  const handleSubmit = async () => {
    if (!color.trim() || !approxArea.trim() || !description.trim()) {
      Alert.alert('Faltan datos', 'Completá el color, la zona aproximada y una breve descripción.');
      return;
    }
    if (!user) {
      router.push('/(auth)/login');
      return;
    }

    try {
      const created = await createReport.mutateAsync({
        reportType: 'found',
        species,
        size,
        sex,
        color,
        hasCollar: false,
        hasIdTag: false,
        description,
        exactLocation: location,
        approxArea,
        eventAt: new Date().toISOString(),
        photoUris: photoUri ? [photoUri] : [],
        contact: {
          contactName: user.fullName.replace(' (DEMO)', ''),
          whatsapp: contactPhone || undefined,
          email: user.email,
        },
      });

      Alert.alert(
        IS_DEMO_MODE ? '¡Gracias por ayudar! (DEMO)' : '¡Gracias por ayudar!',
        'Publicaste el aviso de mascota encontrada.',
        [{ text: 'Ver reporte', onPress: () => router.replace(`/report/${created.id}`) }],
      );
    } catch (err) {
      Alert.alert(
        'No pudimos publicar',
        err instanceof Error ? err.message : 'Intentá nuevamente en unos instantes.',
      );
    }
  };

  return (
    <Screen scroll padded edges={['bottom']} keyboardAware>
      <View style={styles.container}>
        <DemoBanner compact />
        <Text style={styles.subtitle}>
          Publicá una foto y la zona donde lo encontraste. No entregues al animal sin verificar que sea su familia.
        </Text>

        <Pressable onPress={pickPhoto} style={styles.photoBox}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoPreview} contentFit="cover" />
          ) : (
            <View style={styles.photoEmpty}>
              <Ionicons name="camera-outline" size={30} color={colors.primary} />
              <Text style={styles.photoText}>Agregar fotografía</Text>
            </View>
          )}
        </Pressable>

        <View style={styles.group}>
          <Text style={styles.label}>Especie</Text>
          <View style={styles.chips}>
            {SPECIES_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                label={opt.label}
                selected={species === opt.value}
                onPress={() => setSpecies(opt.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Tamaño</Text>
          <View style={styles.chips}>
            {PET_SIZE_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                label={opt.label}
                selected={size === opt.value}
                onPress={() => setSize(opt.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.label}>Sexo aproximado</Text>
          <View style={styles.chips}>
            {PET_SEX_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                label={opt.label}
                selected={sex === opt.value}
                onPress={() => setSex(opt.value)}
              />
            ))}
          </View>
        </View>

        <TextField
          label="Color"
          required
          placeholder="Ej: Negro con patas marrones"
          value={color}
          onChangeText={setColor}
        />

        <LocationPickerField
          value={location}
          onChange={(coord, suggestedArea) => {
            setLocation(coord);
            if (suggestedArea) {
              setApproxArea(suggestedArea);
            }
          }}
          height={210}
        />

        <TextField
          label="Zona aproximada"
          required
          leftIcon="location-outline"
          placeholder="Ej: Villa Crespo · Cerca de Av. Corrientes"
          value={approxArea}
          onChangeText={setApproxArea}
        />

        <TextField
          label="Descripción"
          required
          multiline
          placeholder="¿Cómo lo encontraste? ¿Está a resguardo?"
          value={description}
          onChangeText={setDescription}
        />

        <TextField
          label="WhatsApp de contacto (protegido)"
          leftIcon="logo-whatsapp"
          keyboardType="phone-pad"
          value={contactPhone}
          onChangeText={setContactPhone}
        />

        <Button
          title="Publicar mascota encontrada"
          size="lg"
          fullWidth
          loading={createReport.isPending}
          onPress={handleSubmit}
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
  photoBox: {
    height: 170,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.secondary,
    backgroundColor: colors.primarySoft,
    overflow: 'hidden',
  },
  photoPreview: {
    width: '100%',
    height: '100%',
  },
  photoEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  photoText: {
    ...typography.bodyMedium,
    color: colors.primaryDark,
  },
  group: {
    gap: 6,
  },
  label: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  mapBox: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
});
