import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { STORAGE_KEYS } from '@/constants/config';
import type { LostReportDraft } from '@/types/domain';

const DRAFT_DIR_NAME = 'huellas_draft_photos';

function getDraftDirectory(): Directory {
  const dir = new Directory(Paths.document, DRAFT_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

/**
 * Copia una fotografía seleccionada al almacenamiento privado local de la app
 * para que sobreviva cierres inesperados o limpieza de caché del sistema.
 *
 * IMPORTANTE: en AsyncStorage solo se guarda la URI resultante, nunca Base64.
 */
export async function persistDraftPhoto(sourceUri: string): Promise<string> {
  if (Platform.OS === 'web') {
    return sourceUri;
  }

  // Si ya está dentro de nuestra carpeta de borradores, no duplicarla.
  if (sourceUri.includes(DRAFT_DIR_NAME)) {
    return sourceUri;
  }

  try {
    const dir = getDraftDirectory();
    const extMatch = sourceUri.match(/\.(jpg|jpeg|png|webp)(\?.*)?$/i);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const fileName = `draft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const sourceFile = new File(sourceUri);
    const destFile = new File(dir, fileName);

    await sourceFile.copy(destFile);
    return destFile.uri;
  } catch {
    // Si el proveedor del sistema no permite copiar desde la URI temporal, conservamos la original.
    return sourceUri;
  }
}

export async function removeDraftPhoto(uri: string): Promise<void> {
  if (Platform.OS === 'web' || !uri.includes(DRAFT_DIR_NAME)) {
    return;
  }
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignoramos errores de limpieza de archivos temporales ya eliminados.
  }
}

export async function saveLostReportDraft(draft: LostReportDraft): Promise<void> {
  const payload: LostReportDraft = {
    ...draft,
    updatedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(STORAGE_KEYS.LOST_REPORT_DRAFT, JSON.stringify(payload));
}

export async function loadLostReportDraft(): Promise<LostReportDraft | null> {
  const raw = await AsyncStorage.getItem(STORAGE_KEYS.LOST_REPORT_DRAFT);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as LostReportDraft;
    if (Platform.OS !== 'web' && Array.isArray(parsed.photoUris)) {
      parsed.photoUris = parsed.photoUris.filter((uri) => {
        if (!uri.includes(DRAFT_DIR_NAME)) return true;
        try {
          return new File(uri).exists;
        } catch {
          return false;
        }
      });
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function clearLostReportDraft(deleteFiles = true): Promise<void> {
  if (deleteFiles && Platform.OS !== 'web') {
    const draft = await loadLostReportDraft();
    if (draft?.photoUris?.length) {
      await Promise.all(draft.photoUris.map((uri) => removeDraftPhoto(uri)));
    }
  }
  await AsyncStorage.removeItem(STORAGE_KEYS.LOST_REPORT_DRAFT);
}
