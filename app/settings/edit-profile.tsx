import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import React from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, StyleSheet, Text, View } from 'react-native';
import type { z } from 'zod';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { DemoBanner } from '@/components/ui/StateViews';
import { TextField } from '@/components/ui/TextField';
import { IS_DEMO_MODE } from '@/constants/config';
import { useAuth } from '@/features/auth/AuthContext';
import { editProfileSchema } from '@/lib/validation';
import { colors, spacing, typography } from '@/theme/tokens';

type EditProfileForm = z.infer<typeof editProfileSchema>;

export default function EditProfileScreen() {
  const router = useRouter();
  const { user, updateProfile } = useAuth();

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EditProfileForm>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      fullName: user?.fullName ?? '',
      defaultPhone: user?.defaultPhone ?? '',
      defaultWhatsapp: user?.defaultWhatsapp ?? '',
    },
  });

  const onSubmit = async (data: EditProfileForm) => {
    try {
      await updateProfile({
        fullName: data.fullName,
        defaultPhone: data.defaultPhone || undefined,
        defaultWhatsapp: data.defaultWhatsapp || undefined,
      });
      Alert.alert(
        'Perfil actualizado',
        IS_DEMO_MODE
          ? 'Tus datos se guardaron correctamente (DEMO).'
          : 'Tus datos se guardaron correctamente.',
      );
      router.back();
    } catch (err) {
      Alert.alert(
        'Error al actualizar',
        err instanceof Error ? err.message : 'Intentá nuevamente.',
      );
    }
  };

  return (
    <Screen scroll padded edges={['bottom']} keyboardAware>
      <View style={styles.container}>
        <DemoBanner compact />
        <Text style={styles.intro}>
          Tus teléfonos solo se utilizan para precargar tus reportes y permanecen ocultos detrás del botón de contacto protegido.
        </Text>

        <Controller
          control={control}
          name="fullName"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Nombre completo"
              required
              leftIcon="person-outline"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.fullName?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="defaultPhone"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Teléfono predeterminado"
              leftIcon="call-outline"
              keyboardType="phone-pad"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.defaultPhone?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="defaultWhatsapp"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="WhatsApp predeterminado"
              leftIcon="logo-whatsapp"
              keyboardType="phone-pad"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.defaultWhatsapp?.message}
            />
          )}
        />

        <Button
          title="Guardar cambios"
          size="lg"
          fullWidth
          loading={isSubmitting}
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
  intro: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
