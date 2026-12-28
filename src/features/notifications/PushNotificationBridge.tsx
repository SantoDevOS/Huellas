import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useAuth } from '@/features/auth/AuthContext';

import {
  configureForegroundNotificationHandler,
  registerForPushNotificationsAsync,
} from './pushService';

/**
 * Componente invisible que gestiona el ciclo de vida de las notificaciones push:
 * - Registra el token cuando hay sesión iniciada.
 * - Abre el reporte correcto cuando el usuario toca una alerta (app abierta, fondo o cerrada).
 */
export function PushNotificationBridge() {
  const { user } = useAuth();
  const router = useRouter();
  const lastRegisteredUserRef = useRef<string | null>(null);

  useEffect(() => {
    configureForegroundNotificationHandler();
  }, []);

  useEffect(() => {
    if (!user?.id || user.isDemo) return;
    if (lastRegisteredUserRef.current === user.id) return;

    lastRegisteredUserRef.current = user.id;
    registerForPushNotificationsAsync().catch(() => {});
  }, [user?.id, user?.isDemo]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const handleNotificationData = (data: Record<string, unknown> | undefined) => {
      const reportId = typeof data?.reportId === 'string' ? data.reportId : null;
      if (reportId) {
        router.push(`/report/${reportId}`);
      }
    };

    // Caso 1: el usuario abre la app desde estado cerrado tocando una notificación
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (response) {
          handleNotificationData(
            response.notification.request.content.data as Record<string, unknown> | undefined,
          );
        }
      })
      .catch(() => {});

    // Caso 2: la app estaba en segundo plano o abierta cuando el usuario toca la alerta
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationData(
        response.notification.request.content.data as Record<string, unknown> | undefined,
      );
    });

    return () => {
      subscription.remove();
    };
  }, [router]);

  return null;
}
