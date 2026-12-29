import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { LocationPickerField } from '@/components/domain/LocationPickerField';
import { Screen } from '@/components/layout/Screen';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { DemoBanner, PermissionNotice } from '@/components/ui/StateViews';
import { TextField } from '@/components/ui/TextField';
import {
  DEFAULT_MAP_CENTER,
  IS_DEMO_MODE,
  MAX_REPORT_PHOTOS,
  PET_SEX_OPTIONS,
  PET_SIZE_OPTIONS,
  SPECIES_OPTIONS,
} from '@/constants/config';
import { useAuth } from '@/features/auth/AuthContext';
import { useCreateReport } from '@/features/reports/hooks';
import {
  clearLostReportDraft,
  loadLostReportDraft,
  persistDraftPhoto,
  removeDraftPhoto,
  saveLostReportDraft,
} from '@/lib/draftStorage';
import { getSexLabel, getSizeLabel, getSpeciesLabel } from '@/lib/formatters';
import {
  lostPetStep1Schema,
  lostPetStep2Schema,
  lostPetStep3Schema,
} from '@/lib/validation';
import { colors, radii, spacing, typography } from '@/theme/tokens';
import type { LostReportDraft } from '@/types/domain';

const STEP_LABELS = ['Animal', 'Lugar y fecha', 'Contacto', 'Vista previa'];

function makeInitialDraft(contactName = '', phone = '', whatsapp = '', email = ''): LostReportDraft {
  const now = new Date();
  return {
    step: 0,
    updatedAt: now.toISOString(),
    petName: '',
    species: 'dog',
    breed: '',
    ageApprox: '',
    size: 'medium',
    sex: 'unknown',
    color: '',
    distinctiveMarks: '',
    hasCollar: false,
    collarDescription: '',
    hasIdTag: false,
    respondsTo: '',
    photoUris: [],
    approxArea: '',
    location: {
      latitude: DEFAULT_MAP_CENTER.latitude,
      longitude: DEFAULT_MAP_CENTER.longitude,
    },
    eventDate: new Intl.DateTimeFormat('es-AR').format(now),
    eventTime: now.toTimeString().slice(0, 5),
    lastSeenNote: '',
    circumstances: '',
    additionalInfo: '',
    contactName,
    phone,
    whatsapp,
    email,
  };
}

export default function NewLostReportScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const createReport = useCreateReport();

  const [draft, setDraft] = useState<LostReportDraft>(() =>
    makeInitialDraft(
      user?.fullName.replace(' (DEMO)', '') ?? '',
      user?.defaultPhone ?? '',
      user?.defaultWhatsapp ?? '',
      user?.email ?? '',
    ),
  );
  const [hydrated, setHydrated] = useState(false);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);
  const [draftSavedNotice, setDraftSavedNotice] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Al abrir el formulario, recuperamos cualquier borrador previo desde AsyncStorage.
  useEffect(() => {
    let mounted = true;
    loadLostReportDraft()
      .then((stored) => {
        if (!mounted) return;
        if (stored) {
          setDraft(stored);
          setHasSavedDraft(true);
        }
      })
      .finally(() => {
        if (mounted) setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Guardado automático suave en AsyncStorage (solo metadata JSON + URIs locales, sin Base64).
  useEffect(() => {
    if (!hydrated) return;
    const timeout = setTimeout(() => {
      saveLostReportDraft(draft).catch(() => {});
    }, 500);
    return () => clearTimeout(timeout);
  }, [draft, hydrated]);

  const update = <K extends keyof LostReportDraft>(key: K, value: LostReportDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (errors[key as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key as string];
        return next;
      });
    }
  };

  // Recuperar foto pendiente si Android cerró la app por poca memoria al abrir la cámara
  useEffect(() => {
    ImagePicker.getPendingResultAsync()
      .then(async (pending) => {
        if (!pending || !('assets' in pending) || !pending.assets?.[0]?.uri) return;
        const persistedUri = await persistDraftPhoto(pending.assets[0].uri);
        setDraft((prev) => {
          if (prev.photoUris.includes(persistedUri) || prev.photoUris.length >= MAX_REPORT_PHOTOS) {
            return prev;
          }
          return { ...prev, photoUris: [...prev.photoUris, persistedUri] };
        });
      })
      .catch(() => {});
  }, []);

  const handlePickPhoto = async (fromCamera: boolean) => {
    if (draft.photoUris.length >= MAX_REPORT_PHOTOS) {
      Alert.alert('Límite alcanzado', `Podés adjuntar hasta ${MAX_REPORT_PHOTOS} fotografías.`);
      return;
    }

    try {
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permiso necesario',
          fromCamera
            ? 'Necesitamos permiso de cámara para tomar una foto.'
            : 'Necesitamos permiso para acceder a tu galería de fotos.',
        );
        return;
      }

      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.7,
            allowsEditing: false,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.75,
            allowsEditing: true,
            aspect: [4, 3],
          });

      if (result.canceled || !result.assets?.[0]?.uri) return;

      const persistedUri = await persistDraftPhoto(result.assets[0].uri);
      update('photoUris', [...draft.photoUris, persistedUri]);
    } catch {
      Alert.alert(
        'No pudimos abrir la cámara o galería',
        'Intentá seleccionando una foto desde la galería o cerrando otras apps para liberar memoria.',
      );
    }
  };

  const handleRemovePhoto = async (uri: string) => {
    await removeDraftPhoto(uri);
    update(
      'photoUris',
      draft.photoUris.filter((item) => item !== uri),
    );
  };

  const handleManualSaveDraft = async () => {
    await saveLostReportDraft(draft);
    setDraftSavedNotice(true);
    setTimeout(() => setDraftSavedNotice(false), 2500);
  };

  const handleDiscardDraft = () => {
    Alert.alert('Descartar borrador', 'Se borrarán los datos y fotos guardadas localmente.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Descartar',
        style: 'destructive',
        onPress: async () => {
          await clearLostReportDraft(true);
          setDraft(
            makeInitialDraft(
              user?.fullName.replace(' (DEMO)', '') ?? '',
              user?.defaultPhone ?? '',
              user?.defaultWhatsapp ?? '',
              user?.email ?? '',
            ),
          );
          setHasSavedDraft(false);
          setErrors({});
        },
      },
    ]);
  };

  const validateCurrentStep = (): boolean => {
    let parsed: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } };

    if (draft.step === 0) {
      parsed = lostPetStep1Schema.safeParse(draft);
    } else if (draft.step === 1) {
      parsed = lostPetStep2Schema.safeParse(draft);
    } else if (draft.step === 2) {
      parsed = lostPetStep3Schema.safeParse(draft);
      if (parsed.success && !draft.phone.trim() && !draft.whatsapp.trim() && !draft.email.trim()) {
        setErrors({
          phone: 'Dejá al menos un medio de contacto (teléfono, WhatsApp o correo).',
        });
        return false;
      }
    } else {
      return true;
    }

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      parsed.error?.issues.forEach((issue) => {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      });
      setErrors(nextErrors);
      return false;
    }

    setErrors({});
    return true;
  };

  const goNext = () => {
    if (!validateCurrentStep()) return;
    if (draft.step < 3) {
      update('step', (draft.step + 1) as 0 | 1 | 2 | 3);
    }
  };

  const goBack = () => {
    if (draft.step > 0) {
      update('step', (draft.step - 1) as 0 | 1 | 2 | 3);
    } else {
      router.back();
    }
  };

  const handlePublish = async () => {
    if (!user) {
      Alert.alert('Sesión requerida', 'Iniciá sesión para publicar tu reporte.', [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Iniciar sesión', onPress: () => router.push('/(auth)/login') },
      ]);
      return;
    }

    const descriptionParts = [
      draft.circumstances.trim(),
      draft.lastSeenNote.trim() ? `Última vez visto: ${draft.lastSeenNote.trim()}.` : '',
      draft.distinctiveMarks.trim(),
    ].filter(Boolean);

    try {
      const created = await createReport.mutateAsync({
        reportType: 'lost',
        petName: draft.petName || undefined,
        species: draft.species,
        breed: draft.breed || undefined,
        ageApprox: draft.ageApprox || undefined,
        size: draft.size,
        sex: draft.sex,
        color: draft.color,
        distinctiveMarks: draft.distinctiveMarks || undefined,
        hasCollar: draft.hasCollar,
        collarDescription: draft.collarDescription || undefined,
        hasIdTag: draft.hasIdTag,
        respondsTo: draft.respondsTo || undefined,
        description:
          descriptionParts.join(' ') ||
          `${getSpeciesLabel(draft.species)} de color ${draft.color} perdido en ${draft.approxArea}.`,
        circumstances: draft.circumstances || undefined,
        additionalInfo: draft.additionalInfo || undefined,
        exactLocation: draft.location,
        approxArea: draft.approxArea,
        eventAt: new Date().toISOString(),
        photoUris: draft.photoUris,
        contact: {
          contactName: draft.contactName,
          phone: draft.phone || undefined,
          whatsapp: draft.whatsapp || undefined,
          email: draft.email || undefined,
        },
      });

      await clearLostReportDraft(false);
      Alert.alert(
        IS_DEMO_MODE ? '¡Reporte publicado (DEMO)!' : '¡Reporte publicado!',
        IS_DEMO_MODE
          ? 'Ya aparece en el muro y el mapa con ubicación aproximada fija.'
          : 'Ya aparece en el muro y el mapa con ubicación aproximada fija. Las alertas push automáticas se activarán en la Fase 5.',
        [
          {
            text: 'Ver publicación',
            onPress: () => router.replace(`/report/${created.id}`),
          },
        ],
      );
    } catch {
      Alert.alert('Error', 'No pudimos publicar el reporte. Tus datos siguen guardados como borrador.');
    }
  };

  return (
    <Screen scroll padded edges={['bottom']} keyboardAware>
      <View style={styles.container}>
        <DemoBanner compact />

        {!user ? (
          <PermissionNotice
            icon="person-outline"
            title="Iniciá sesión para publicar"
            description="Podés completar el formulario ahora (tu progreso se guarda como borrador local) e ingresar antes de publicar."
            actionLabel="Iniciar sesión"
            onAction={() => router.push('/(auth)/login')}
          />
        ) : null}

        {hasSavedDraft ? (
          <View style={styles.draftBanner}>
            <Ionicons name="save-outline" size={16} color={colors.primaryDark} />
            <Text style={styles.draftBannerText}>
              Recuperamos tu borrador local automáticamente.
            </Text>
            <Pressable onPress={handleDiscardDraft} hitSlop={8}>
              <Text style={styles.discardText}>Descartar</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Indicador de pasos */}
        <View style={styles.stepper}>
          {STEP_LABELS.map((label, idx) => {
            const active = idx === draft.step;
            const done = idx < draft.step;
            return (
              <Pressable
                key={label}
                onPress={() => {
                  if (idx <= draft.step) update('step', idx as 0 | 1 | 2 | 3);
                }}
                style={styles.stepItem}
              >
                <View
                  style={[
                    styles.stepDot,
                    done && styles.stepDotDone,
                    active && styles.stepDotActive,
                  ]}
                >
                  {done ? (
                    <Ionicons name="checkmark" size={14} color={colors.white} />
                  ) : (
                    <Text style={[styles.stepNum, active && styles.stepNumActive]}>
                      {idx + 1}
                    </Text>
                  )}
                </View>
                <Text style={[styles.stepLabel, active && styles.stepLabelActive]} numberOfLines={1}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {draft.step === 0 ? (
          <View style={styles.stepBody}>
            <Text style={styles.stepTitle}>Información del animal</Text>
            <Text style={styles.stepSubtitle}>
              Completá lo esencial primero. Podés sumar más detalles cuando estés listo.
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Fotografías ({draft.photoUris.length}/{MAX_REPORT_PHOTOS})</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photosRow}>
                <Pressable onPress={() => handlePickPhoto(false)} style={styles.addPhotoBtn}>
                  <Ionicons name="images-outline" size={22} color={colors.primary} />
                  <Text style={styles.addPhotoText}>Galería</Text>
                </Pressable>
                <Pressable onPress={() => handlePickPhoto(true)} style={styles.addPhotoBtn}>
                  <Ionicons name="camera-outline" size={22} color={colors.primary} />
                  <Text style={styles.addPhotoText}>Cámara</Text>
                </Pressable>
                {draft.photoUris.map((uri, idx) => (
                  <View key={`${uri}-${idx}`} style={styles.photoThumbWrap}>
                    <Image source={{ uri }} style={styles.photoThumb} contentFit="cover" />
                    <Pressable onPress={() => handleRemovePhoto(uri)} style={styles.removePhoto}>
                      <Ionicons name="close" size={14} color={colors.white} />
                    </Pressable>
                    {idx === 0 ? (
                      <View style={styles.primaryTag}>
                        <Text style={styles.primaryTagText}>Principal</Text>
                      </View>
                    ) : null}
                  </View>
                ))}
              </ScrollView>
              <Text style={styles.helperSmall}>
                Las fotos se guardan como archivos locales (sin Base64) para cuidar la memoria del dispositivo.
              </Text>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Especie *</Text>
              <View style={styles.chipsWrap}>
                {SPECIES_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    selected={draft.species === opt.value}
                    onPress={() => update('species', opt.value)}
                  />
                ))}
              </View>
            </View>

            <TextField
              label="Color principal"
              required
              placeholder="Ej: Crema con mancha blanca en el pecho"
              value={draft.color}
              onChangeText={(v) => update('color', v)}
              error={errors.color}
            />

            <TextField
              label="Nombre (si tiene)"
              placeholder="Ej: Luna"
              value={draft.petName}
              onChangeText={(v) => update('petName', v)}
            />

            <View style={styles.twoCols}>
              <View style={styles.flex}>
                <TextField
                  label="Raza (opcional)"
                  placeholder="Ej: Mestiza"
                  value={draft.breed}
                  onChangeText={(v) => update('breed', v)}
                />
              </View>
              <View style={styles.flex}>
                <TextField
                  label="Edad aprox."
                  placeholder="Ej: 3 años"
                  value={draft.ageApprox}
                  onChangeText={(v) => update('ageApprox', v)}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Tamaño</Text>
              <View style={styles.chipsWrap}>
                {PET_SIZE_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    selected={draft.size === opt.value}
                    onPress={() => update('size', opt.value)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Sexo</Text>
              <View style={styles.chipsWrap}>
                {PET_SEX_OPTIONS.map((opt) => (
                  <Chip
                    key={opt.value}
                    label={opt.label}
                    selected={draft.sex === opt.value}
                    onPress={() => update('sex', opt.value)}
                  />
                ))}
              </View>
            </View>

            <TextField
              label="Características particulares"
              placeholder="Cicatrices, forma de orejas, carácter..."
              multiline
              value={draft.distinctiveMarks}
              onChangeText={(v) => update('distinctiveMarks', v)}
            />

            <Card muted style={styles.switchCard}>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>¿Llevaba collar o correa?</Text>
                <Switch
                  value={draft.hasCollar}
                  onValueChange={(v) => update('hasCollar', v)}
                  trackColor={{ false: colors.borderStrong, true: colors.secondary }}
                  thumbColor={draft.hasCollar ? colors.primary : colors.white}
                />
              </View>
              {draft.hasCollar ? (
                <TextField
                  placeholder="Color o detalle del collar/correa"
                  value={draft.collarDescription}
                  onChangeText={(v) => update('collarDescription', v)}
                />
              ) : null}
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>¿Tiene chapita identificatoria?</Text>
                <Switch
                  value={draft.hasIdTag}
                  onValueChange={(v) => update('hasIdTag', v)}
                  trackColor={{ false: colors.borderStrong, true: colors.secondary }}
                  thumbColor={draft.hasIdTag ? colors.primary : colors.white}
                />
              </View>
            </Card>

            <TextField
              label="Nombre al que responde"
              placeholder="Ej: Luni, bebé"
              value={draft.respondsTo}
              onChangeText={(v) => update('respondsTo', v)}
            />
          </View>
        ) : null}

        {draft.step === 1 ? (
          <View style={styles.stepBody}>
            <Text style={styles.stepTitle}>¿Dónde y cuándo se perdió?</Text>
            <Text style={styles.stepSubtitle}>
              Tocá el mapa para ubicar el último punto conocido. Al publicar generaremos una única ubicación aproximada fija para proteger tu domicilio.
            </Text>

            <LocationPickerField
              value={draft.location}
              onChange={(coord, suggestedArea) => {
                update('location', coord);
                if (suggestedArea) {
                  update('approxArea', suggestedArea);
                }
              }}
              height={240}
            />

            <TextField
              label="Zona o referencia aproximada"
              required
              leftIcon="location-outline"
              placeholder="Ej: Palermo · Cerca de Plaza Serrano"
              value={draft.approxArea}
              onChangeText={(v) => update('approxArea', v)}
              error={errors.approxArea}
            />

            <View style={styles.twoCols}>
              <View style={styles.flex}>
                <TextField
                  label="Fecha"
                  required
                  placeholder="DD/MM/AAAA"
                  value={draft.eventDate}
                  onChangeText={(v) => update('eventDate', v)}
                  error={errors.eventDate}
                />
              </View>
              <View style={styles.flex}>
                <TextField
                  label="Hora aprox."
                  required
                  placeholder="HH:MM"
                  value={draft.eventTime}
                  onChangeText={(v) => update('eventTime', v)}
                  error={errors.eventTime}
                />
              </View>
            </View>

            <TextField
              label="Última vez visto"
              placeholder="Ej: Salió corriendo hacia Av. Santa Fe"
              value={draft.lastSeenNote}
              onChangeText={(v) => update('lastSeenNote', v)}
            />

            <TextField
              label="Circunstancias"
              placeholder="Contanos brevemente qué pasó..."
              multiline
              value={draft.circumstances}
              onChangeText={(v) => update('circumstances', v)}
            />

            <TextField
              label="Información adicional"
              placeholder="Si es miedoso, si necesita medicación, etc."
              multiline
              value={draft.additionalInfo}
              onChangeText={(v) => update('additionalInfo', v)}
            />
          </View>
        ) : null}

        {draft.step === 2 ? (
          <View style={styles.stepBody}>
            <Text style={styles.stepTitle}>Datos de contacto protegidos</Text>
            <Text style={styles.stepSubtitle}>
              Esta información NO se muestra abierta en el muro. Solo usuarios registrados que toquen &ldquo;Contactar responsable&rdquo; podrán verla.
            </Text>

            <TextField
              label="Nombre del responsable"
              required
              leftIcon="person-outline"
              value={draft.contactName}
              onChangeText={(v) => update('contactName', v)}
              error={errors.contactName}
            />

            <TextField
              label="Teléfono"
              leftIcon="call-outline"
              keyboardType="phone-pad"
              placeholder="+54 9 11 ..."
              value={draft.phone}
              onChangeText={(v) => update('phone', v)}
              error={errors.phone}
            />

            <TextField
              label="WhatsApp"
              leftIcon="logo-whatsapp"
              keyboardType="phone-pad"
              placeholder="+54 9 11 ..."
              value={draft.whatsapp}
              onChangeText={(v) => update('whatsapp', v)}
            />

            <TextField
              label="Correo electrónico"
              leftIcon="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
              value={draft.email}
              onChangeText={(v) => update('email', v)}
              error={errors.email}
            />
          </View>
        ) : null}

        {draft.step === 3 ? (
          <View style={styles.stepBody}>
            <Text style={styles.stepTitle}>Vista previa antes de publicar</Text>
            <Text style={styles.stepSubtitle}>
              Revisá que los datos sean correctos. Podrás editarlos o marcar la mascota como encontrada en cualquier momento.
            </Text>

            <Card style={styles.previewCard}>
              {draft.photoUris[0] ? (
                <Image
                  source={{ uri: draft.photoUris[0] }}
                  style={styles.previewImage}
                  contentFit="cover"
                />
              ) : null}
              <Badge label="Perdido" tone="lost" />
              <Text style={styles.previewTitle}>
                {draft.petName.trim() || `${getSpeciesLabel(draft.species)} perdido`}
              </Text>
              <Text style={styles.previewMeta}>
                {getSpeciesLabel(draft.species)}
                {draft.breed ? ` · ${draft.breed}` : ''} · {getSizeLabel(draft.size)} ·{' '}
                {getSexLabel(draft.sex)} · {draft.color}
              </Text>
              <Text style={styles.previewBody}>
                Zona: {draft.approxArea} · {draft.eventDate} {draft.eventTime}
              </Text>
              {draft.circumstances ? (
                <Text style={styles.previewBody}>{draft.circumstances}</Text>
              ) : null}
              <View style={styles.previewContact}>
                <Ionicons name="lock-closed" size={14} color={colors.primaryDark} />
                <Text style={styles.previewContactText}>
                  Contacto protegido: {draft.contactName} (solo visible al solicitar contacto)
                </Text>
              </View>
            </Card>
          </View>
        ) : null}

        <View style={styles.actions}>
          <View style={styles.secondaryActions}>
            <Button title={draft.step === 0 ? 'Salir' : 'Atrás'} variant="outline" onPress={goBack} style={styles.flex} />
            <Button
              title={draftSavedNotice ? 'Borrador guardado' : 'Guardar borrador'}
              variant="secondary"
              icon={draftSavedNotice ? 'checkmark' : 'save-outline'}
              onPress={handleManualSaveDraft}
              style={styles.flex}
            />
          </View>

          {draft.step < 3 ? (
            <Button title="Continuar" size="lg" fullWidth onPress={goNext} />
          ) : (
            <Button
              title="Publicar y alertar vecinos"
              variant="emergency"
              size="lg"
              icon="megaphone-outline"
              fullWidth
              loading={createReport.isPending}
              onPress={handlePublish}
            />
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xs,
    gap: spacing.md,
  },
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sm,
  },
  draftBannerText: {
    flex: 1,
    ...typography.small,
    color: colors.primaryDark,
  },
  discardText: {
    ...typography.small,
    color: colors.emergencyDark,
    fontWeight: '700',
  },
  stepper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  stepItem: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: {
    backgroundColor: colors.emergency,
    borderColor: colors.emergency,
  },
  stepDotDone: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stepNum: {
    ...typography.small,
    color: colors.textSecondary,
  },
  stepNumActive: {
    color: colors.white,
  },
  stepLabel: {
    ...typography.small,
    fontSize: 11,
    color: colors.textMuted,
  },
  stepLabelActive: {
    color: colors.text,
    fontWeight: '700',
  },
  stepBody: {
    gap: spacing.md,
  },
  stepTitle: {
    ...typography.h2,
    color: colors.text,
  },
  stepSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.text,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  photosRow: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  addPhotoBtn: {
    width: 84,
    height: 84,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.secondary,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  addPhotoText: {
    ...typography.small,
    color: colors.primaryDark,
  },
  photoThumbWrap: {
    width: 84,
    height: 84,
    borderRadius: radii.md,
    overflow: 'hidden',
    position: 'relative',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  removePhoto: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(38,51,44,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryTag: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(66,107,85,0.88)',
    paddingVertical: 2,
    alignItems: 'center',
  },
  primaryTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.white,
  },
  helperSmall: {
    ...typography.small,
    fontWeight: '400',
    color: colors.textMuted,
  },
  twoCols: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  switchCard: {
    gap: spacing.sm,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  switchLabel: {
    ...typography.bodyMedium,
    color: colors.text,
    flex: 1,
  },
  mapBox: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  coordHint: {
    ...typography.small,
    fontWeight: '500',
    color: colors.textMuted,
    marginTop: -spacing.xs,
  },
  previewCard: {
    gap: spacing.xs + 2,
  },
  previewImage: {
    width: '100%',
    height: 190,
    borderRadius: radii.md,
    marginBottom: 4,
  },
  previewTitle: {
    ...typography.h2,
    color: colors.text,
  },
  previewMeta: {
    ...typography.caption,
    color: colors.primaryDark,
    fontWeight: '600',
  },
  previewBody: {
    ...typography.body,
    color: colors.textSecondary,
  },
  previewContact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginTop: 4,
  },
  previewContactText: {
    flex: 1,
    ...typography.small,
    color: colors.primaryDark,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
