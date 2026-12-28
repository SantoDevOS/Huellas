import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase';

const LAST_PUSH_TOKEN_KEY = '@huellas/last_push_token_v1';
export const LOST_PETS_CHANNEL_ID = 'lost-pets';

export type PushRegistrationStatus =
  | { state: 'registered'; token: string }
  | { state: 'unsupported_web' }
  | { state: 'unsupported_simulator' }
  | { state: 'requires_dev_build' }
  | { state: 'missing_project_id' }
  | { state: 'denied' }
  | { state: 'error'; message: string };

let handlerConfigured = false;

export function configureForegroundNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(LOST_PETS_CHANNEL_ID, {
    name: 'Alertas de mascotas perdidas',
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 250, 200, 250],
    lightColor: '#D93636',
    sound: 'default',
    description: 'Avisos prioritarios cuando se pierde una mascota cerca de tus zonas.',
  });
}

function isRunningInExpoGoAndroid(): boolean {
  return (
    Platform.OS === 'android' &&
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient
  );
}

/**
 * Registra el dispositivo actual en Expo Push Service y guarda su token en Supabase
 * mediante la RPC segura `register_device_token`.
 */
export async function registerForPushNotificationsAsync(): Promise<PushRegistrationStatus> {
  if (Platform.OS === 'web') {
    return { state: 'unsupported_web' };
  }

  if (isRunningInExpoGoAndroid()) {
    return { state: 'requires_dev_build' };
  }

  if (!Device.isDevice) {
    return { state: 'unsupported_simulator' };
  }

  try {
    configureForegroundNotificationHandler();
    await ensureAndroidChannel();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return { state: 'denied' };
    }

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

    if (!projectId) {
      return { state: 'missing_project_id' };
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    const token = tokenResponse.data;

    if (!env.useDemoMode && env.isSupabaseConfigured) {
      const { error } = await supabase.rpc('register_device_token', {
        p_token: token,
        p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
        p_device_name: Device.modelName ?? null,
      });

      if (error) {
        return { state: 'error', message: error.message };
      }
    }

    await AsyncStorage.setItem(LAST_PUSH_TOKEN_KEY, token);
    return { state: 'registered', token };
  } catch (err) {
    return {
      state: 'error',
      message:
        err instanceof Error ? err.message : 'No pudimos registrar el dispositivo para alertas.',
    };
  }
}

/**
 * Desactiva el token del dispositivo al cerrar sesión para no filtrar alertas
 * hacia una cuenta distinta.
 */
export async function deactivateCurrentPushToken(): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const token = await AsyncStorage.getItem(LAST_PUSH_TOKEN_KEY);
    if (!token) return;

    if (!env.useDemoMode && env.isSupabaseConfigured) {
      await supabase.rpc('deactivate_device_token', { p_token: token });
    }

    await AsyncStorage.removeItem(LAST_PUSH_TOKEN_KEY);
  } catch {
    // No bloquear el cierre de sesión si falla la red
  }
}
