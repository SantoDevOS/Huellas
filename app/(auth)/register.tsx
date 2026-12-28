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
import { useAuth } from '@/features/auth/AuthContext';
import { registerSchema } from '@/lib/validation';
import { colors, spacing, typography } from '@/theme/tokens';

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterScreen() {
  const router = useRouter();
  const { signUp } = useAuth();

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (data: RegisterForm) => {
    try {
      await signUp(data.fullName, data.email, data.password);
      Alert.alert('¡Bienvenido a Huellas!', 'Tu cuenta fue creada correctamente.');
      router.replace('/(tabs)');
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'No pudimos crear la cuenta. Intentá nuevamente.';
      Alert.alert('Registro', message);
    }
  };

  return (
    <Screen scroll padded edges={['bottom']} keyboardAware>
      <View style={styles.container}>
        <Text style={styles.intro}>
          Tu información privada nunca se expone públicamente en el muro.
        </Text>
        <DemoBanner />

        <Controller
          control={control}
          name="fullName"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Nombre y apellido"
              required
              leftIcon="person-outline"
              placeholder="Ej: Sofía Martínez"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.fullName?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Correo electrónico"
              required
              leftIcon="mail-outline"
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="tu@correo.com"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.email?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Contraseña"
              required
              leftIcon="lock-closed-outline"
              isPassword
              placeholder="Mínimo 8 caracteres"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
            />
          )}
        />

        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Repetir contraseña"
              required
              leftIcon="shield-checkmark-outline"
              isPassword
              placeholder="Escribí la misma contraseña"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.confirmPassword?.message}
            />
          )}
        />

        <Button
          title="Crear cuenta"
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
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  intro: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
