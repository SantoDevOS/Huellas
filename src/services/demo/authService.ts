import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '@/constants/config';
import { DEMO_CURRENT_USER } from '@/data/demo/demoData';
import type { AuthService } from '@/services/contracts';
import type { Profile } from '@/types/domain';

import { demoDelay } from './delay';

let currentProfile: Profile | null = null;

export const demoAuthService: AuthService = {
  async getSessionProfile() {
    await demoDelay(120);
    if (currentProfile) return currentProfile;

    const raw = await AsyncStorage.getItem(STORAGE_KEYS.DEMO_SESSION);
    if (!raw) {
      // Para agilizar la evaluación visual en Fase 2 iniciamos con sesión DEMO activa;
      // el usuario puede cerrar sesión desde Perfil y probar Login/Registro/Recuperación.
      currentProfile = { ...DEMO_CURRENT_USER };
      await AsyncStorage.setItem(STORAGE_KEYS.DEMO_SESSION, JSON.stringify(currentProfile));
      return currentProfile;
    }

    try {
      const parsed = JSON.parse(raw) as Profile | { signedOut: true };
      if ('signedOut' in parsed) {
        currentProfile = null;
        return null;
      }
      currentProfile = parsed;
      return currentProfile;
    } catch {
      return null;
    }
  },

  async signIn(email: string, _password: string) {
    await demoDelay(450);
    currentProfile = {
      ...DEMO_CURRENT_USER,
      email: email.trim().toLowerCase(),
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(STORAGE_KEYS.DEMO_SESSION, JSON.stringify(currentProfile));
    return currentProfile;
  },

  async signUp(fullName: string, email: string, _password: string) {
    await demoDelay(550);
    const now = new Date().toISOString();
    currentProfile = {
      id: DEMO_CURRENT_USER.id,
      fullName: `${fullName.trim()} (DEMO)`,
      email: email.trim().toLowerCase(),
      role: 'user',
      createdAt: now,
      updatedAt: now,
      isDemo: true,
    };
    await AsyncStorage.setItem(STORAGE_KEYS.DEMO_SESSION, JSON.stringify(currentProfile));
    return currentProfile;
  },

  async signOut() {
    await demoDelay(200);
    currentProfile = null;
    await AsyncStorage.setItem(STORAGE_KEYS.DEMO_SESSION, JSON.stringify({ signedOut: true }));
  },

  async requestPasswordReset(_email: string) {
    await demoDelay(400);
    // En Fase 3 se conectará con supabase.auth.resetPasswordForEmail()
  },

  async updateProfile(patch) {
    await demoDelay(300);
    if (!currentProfile) {
      throw new Error('No hay sesión activa.');
    }
    currentProfile = {
      ...currentProfile,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(STORAGE_KEYS.DEMO_SESSION, JSON.stringify(currentProfile));
    return currentProfile;
  },
};
