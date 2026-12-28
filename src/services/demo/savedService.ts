import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '@/constants/config';
import type { SavedReportsService } from '@/services/contracts';

const DEFAULT_SAVED = ['demo-rep-luna'];

async function readSaved(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.DEMO_SAVED_IDS);
  if (!raw) return [...DEFAULT_SAVED];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_SAVED];
  } catch {
    return [...DEFAULT_SAVED];
  }
}

export const demoSavedReportsService: SavedReportsService = {
  async listSavedIds(_userId: string) {
    return readSaved();
  },

  async toggleSaved(_userId: string, reportId: string) {
    const current = await readSaved();
    const exists = current.includes(reportId);
    const next = exists ? current.filter((id) => id !== reportId) : [reportId, ...current];
    await AsyncStorage.setItem(STORAGE_KEYS.DEMO_SAVED_IDS, JSON.stringify(next));
    return next;
  },
};
