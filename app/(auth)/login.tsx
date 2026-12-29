import { zodResolver } from '@hookform/resolvers/zod';
import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { z } from 'zod';

import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { DemoBanner } from '@/components/ui/StateViews';
import { TextField } from '@/components/ui/TextField';
import { IS_DEMO_MODE } from '@/constants/config';
import { useAuth } from '@/features/auth/AuthContext';
import { loginSchema } from '@/lib/validation';
import { colors, radii, spacing, typography } from '@/theme/tokens';

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: IS_DEMO_MODE ? 'sofia.demo@huellas.app' : '',
      password: '',
    },
  });

  const onSubmit = async (data: LoginForm) => {
    setFormError(null);
    try {
      await signIn(data.email, data.password);
      router.replace('/(tabs)');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      if (/invalid login credentials/i.test(raw)) {
        setFormError('Correo o contraseña incorrectos.');
      } else if (/email not confirmed/i.test(raw)) {
        setFormError('Necesitás confirmar tu correo electrónico antes de iniciar sesión.');
      } else {
        setFormError(raw || 'No pudimos iniciar sesión. Revisá tus datos e intentá nuevamente.');
      }
    }
  };

  return (
    <Screen scroll padded keyboardAware>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.brand}>
        <View style={styles.logoCircle}>
          <Ionicons name="paw" size={34} color={colors.white} />
        </View>
        <Text style={styles.title}>Bienvenido a Huellas</Text>
        <Text style={styles.subtitle}>
          Ingresá para publicar reportes, recibir alertas cercanas y ayudar a reunir familias.
        </Text>
      </View>

      <DemoBanner />

      <View style={styles.form}>
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Correo electrónico"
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
              leftIcon="lock-closed-outline"
              isPassword
              placeholder={IS_DEMO_MODE ? 'Mínimo 6 caracteres (DEMO: cualquiera)' : 'Tu contraseña'}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
            />
          )}
        />

        {formError ? <Text style={styles.formError}>{formError}</Text> : null}

        <Link href="/(auth)/forgot-password" asChild>
          <Pressable style={styles.forgotLink}>
            <Text style={styles.linkText}>¿Olvidaste tu contraseña?</Text>
          </Pressable>
        </Link>

        <Button
          title="Iniciar sesión"
          size="lg"
          fullWidth
          loading={isSubmitting}
          onPress={() => handleSubmit(onSubmit)()}
        />
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>¿Todavía no tenés cuenta?</Text>
        <Link href="/(auth)/register" asChild>
          <Pressable>
            <Text style={styles.linkTextBold}>Crear cuenta</Text>
          </Pressable>
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    paddingVertical: spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  brand: {
    alignItems: 'center',
    gap: spacing.xs,
    marginVertical: spacing.lg,
  },
  logoCircle: {
    width: 72,
    height: 72,
    borderRadius: radii.xl,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.hero,
    color: colors.text,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 320,
  },
  form: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  formError: {
    ...typography.caption,
    color: colors.emergencyDark,
    textAlign: 'center',
  },
  forgotLink: {
    alignSelf: 'flex-end',
  },
  linkText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  linkTextBold: {
    ...typography.bodyMedium,
    color: colors.primary,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xl,
  },
  footerText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
