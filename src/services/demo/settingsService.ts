import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '@/constants/config';
import { DEMO_NOTIFICATION_PREFS, DEMO_USER_LOCATIONS } from '@/data/demo/demoData';
import type { SettingsService } from '@/services/contracts';
import type { NotificationPreferences, UserLocation } from '@/types/domain';

import { demoDelay } from './delay';

async function readPrefs(): Promise<NotificationPreferences> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.DEMO_PREFS);
  if (!raw) return { ...DEMO_NOTIFICATION_PREFS };
  try {
    return JSON.parse(raw) as NotificationPreferences;
  } catch {
    return { ...DEMO_NOTIFICATION_PREFS };
  }
}

async function readLocations(): Promise<UserLocation[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.DEMO_LOCATIONS);
  if (!raw) return DEMO_USER_LOCATIONS.map((l) => ({ ...l }));
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEMO_USER_LOCATIONS.map((l) => ({ ...l }));
  } catch {
    return DEMO_USER_LOCATIONS.map((l) => ({ ...l }));
  }
}

export const demoSettingsService: SettingsService = {
  async getNotificationPreferences(_userId) {
    await demoDelay(120);
    return readPrefs();
  },

  async updateNotificationPreferences(userId, patch) {
    await demoDelay(180);
    const current = await readPrefs();
    const next: NotificationPreferences = {
      ...current,
      ...patch,
      userId,
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(STORAGE_KEYS.DEMO_PREFS, JSON.stringify(next));
    return next;
  },

  async listUserLocations(_userId) {
    await demoDelay(150);
    return readLocations();
  },

  async saveUserLocation(location) {
    await demoDelay(220);
    const current = await readLocations();
    const now = new Date().toISOString();

    if (location.id) {
      const idx = current.findIndex((item) => item.id === location.id);
      if (idx !== -1) {
        const updated: UserLocation = {
          ...current[idx],
          ...location,
          id: location.id,
          updatedAt: now,
        };
        const next = [...current.slice(0, idx), updated, ...current.slice(idx + 1)];
        await AsyncStorage.setItem(STORAGE_KEYS.DEMO_LOCATIONS, JSON.stringify(next));
        return updated;
      }
    }

    const created: UserLocation = {
      ...location,
      id: `demo-loc-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };
    const next = [...current, created];
    await AsyncStorage.setItem(STORAGE_KEYS.DEMO_LOCATIONS, JSON.stringify(next));
    return created;
  },

  async deleteUserLocation(id) {
    await demoDelay(180);
    const current = await readLocations();
    const next = current.filter((item) => item.id !== id);
    await AsyncStorage.setItem(STORAGE_KEYS.DEMO_LOCATIONS, JSON.stringify(next));
  },
};
