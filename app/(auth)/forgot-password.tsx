import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, Text, View } from 'react-native';
import type { z } from 'zod';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { IS_DEMO_MODE } from '@/constants/config';
import { forgotPasswordSchema } from '@/lib/validation';
import { services } from '@/services';
import { colors, spacing, typography } from '@/theme/tokens';

type ForgotForm = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [sent, setSent] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (data: ForgotForm) => {
    try {
      await services.auth.requestPasswordReset(data.email);
      setSent(true);
    } catch {
      setSent(false);
    }
  };

  return (
    <Screen scroll padded edges={['bottom']} keyboardAware>
      <View style={styles.container}>
        {sent ? (
          <Card style={styles.sentCard}>
            <Ionicons name="checkmark-circle" size={44} color={colors.primary} />
            <Text style={styles.sentTitle}>
              {IS_DEMO_MODE ? 'Solicitud registrada (DEMO)' : 'Revisá tu correo electrónico'}
            </Text>
            <Text style={styles.sentDesc}>
              {IS_DEMO_MODE
                ? 'En modo real, Supabase Auth enviará un enlace seguro de recuperación al correo indicado.'
                : 'Si el correo está registrado, te enviamos un enlace seguro para restablecer tu contraseña.'}
            </Text>
            <Button title="Volver a iniciar sesión" onPress={() => router.back()} fullWidth />
          </Card>
        ) : (
          <>
            <Text style={styles.intro}>
              Ingresá el correo con el que te registraste y te enviaremos instrucciones para restablecer tu contraseña.
            </Text>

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

            <Button
              title="Enviar enlace"
              size="lg"
              fullWidth
              loading={isSubmitting}
              onPress={() => handleSubmit(onSubmit)()}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  intro: {
    ...typography.body,
    color: colors.textSecondary,
  },
  sentCard: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  sentTitle: {
    ...typography.h2,
    color: colors.text,
  },
  sentDesc: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
