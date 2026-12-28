import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider } from '@/features/auth/AuthContext';
import { PushNotificationBridge } from '@/features/notifications/PushNotificationBridge';
import { queryClient } from '@/lib/queryClient';
import { colors } from '@/theme/tokens';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <PushNotificationBridge />
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.background },
              headerShadowVisible: false,
              headerTintColor: colors.text,
              headerTitleStyle: { fontWeight: '700' },
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)/register" options={{ title: 'Crear cuenta' }} />
            <Stack.Screen
              name="(auth)/forgot-password"
              options={{ title: 'Recuperar contraseña' }}
            />
            <Stack.Screen name="report/new-lost" options={{ title: 'Reportar mascota perdida' }} />
            <Stack.Screen name="report/new-found" options={{ title: 'Mascota encontrada' }} />
            <Stack.Screen name="report/[id]/index" options={{ title: 'Detalle del reporte' }} />
            <Stack.Screen name="report/[id]/edit" options={{ title: 'Editar reporte' }} />
            <Stack.Screen name="report/[id]/sighting" options={{ title: 'Informar avistamiento' }} />
            <Stack.Screen name="settings/edit-profile" options={{ title: 'Editar perfil' }} />
            <Stack.Screen
              name="settings/notifications"
              options={{ title: 'Alertas y notificaciones' }}
            />
            <Stack.Screen name="settings/locations" options={{ title: 'Zonas de interés' }} />
            <Stack.Screen name="settings/my-reports" options={{ title: 'Mis reportes' }} />
          </Stack>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
