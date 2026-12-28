import type {
  AlertRadiusKm,
  ModerationReason,
  PetSex,
  PetSize,
  ReportStatus,
  Species,
} from '@/types/domain';

export const APP_NAME = 'Huellas';
export const IS_DEMO_MODE = true; // Cambiará cuando conectemos Supabase en Fase 3.

export const STORAGE_KEYS = {
  LOST_REPORT_DRAFT: '@huellas/lost_report_draft_v1',
  FOUND_REPORT_DRAFT: '@huellas/found_report_draft_v1',
  DEMO_SESSION: '@huellas/demo_session_v1',
  DEMO_SAVED_IDS: '@huellas/demo_saved_ids_v1',
  DEMO_PREFS: '@huellas/demo_notification_prefs_v1',
  DEMO_LOCATIONS: '@huellas/demo_user_locations_v1',
} as const;

export const ALERT_RADII: AlertRadiusKm[] = [1, 3, 5, 10];

export const SPECIES_OPTIONS: { value: Species; label: string; plural: string }[] = [
  { value: 'dog', label: 'Perro', plural: 'Perros' },
  { value: 'cat', label: 'Gato', plural: 'Gatos' },
  { value: 'other', label: 'Otro', plural: 'Otros' },
];

export const PET_SIZE_OPTIONS: { value: PetSize; label: string }[] = [
  { value: 'small', label: 'Pequeño' },
  { value: 'medium', label: 'Mediano' },
  { value: 'large', label: 'Grande' },
];

export const PET_SEX_OPTIONS: { value: PetSex; label: string }[] = [
  { value: 'male', label: 'Macho' },
  { value: 'female', label: 'Hembra' },
  { value: 'unknown', label: 'No sé' },
];

export const STATUS_LABELS: Record<ReportStatus, string> = {
  active: 'Perdido',
  monitoring: 'En seguimiento',
  reunited: 'Encontrado',
  closed: 'Cerrado',
};

export const MODERATION_REASONS: { value: ModerationReason; label: string }[] = [
  { value: 'spam', label: 'Spam o publicación repetida' },
  { value: 'scam', label: 'Posible estafa o pedido de dinero' },
  { value: 'false_info', label: 'Información falsa o engañosa' },
  { value: 'privacy', label: 'Expone datos personales sensibles' },
  { value: 'inappropriate', label: 'Contenido inapropiado' },
  { value: 'other', label: 'Otro motivo' },
];

export const DEFAULT_MAP_CENTER = {
  // Referencia DEMO (Buenos Aires - Palermo / Villa Crespo)
  latitude: -34.5885,
  longitude: -58.4275,
  latitudeDelta: 0.045,
  longitudeDelta: 0.045,
};

export const MAX_REPORT_PHOTOS = 5;
export const APPROX_OFFSET_METERS_MIN = 110;
export const APPROX_OFFSET_METERS_MAX = 190;
