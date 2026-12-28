/**
 * Modelos de dominio de Huellas.
 *
 * Están alineados 1:1 con el esquema PostgreSQL + PostGIS aprobado en la Fase 1
 * para que reemplazar los repositorios DEMO por Supabase en la Fase 3 no obligue
 * a reescribir pantallas ni componentes.
 */

export type ReportType = 'lost' | 'found';
export type ReportStatus = 'active' | 'monitoring' | 'reunited' | 'closed';
export type ModerationStatus = 'visible' | 'flagged' | 'hidden';
export type Species = 'dog' | 'cat' | 'other';
export type PetSize = 'small' | 'medium' | 'large';
export type PetSex = 'male' | 'female' | 'unknown';
export type AlertRadiusKm = 1 | 3 | 5 | 10;
export type UserRole = 'user' | 'moderator' | 'admin';
export type LocationSource = 'manual_zone' | 'last_foreground';
export type ModerationReason =
  | 'spam'
  | 'scam'
  | 'inappropriate'
  | 'false_info'
  | 'privacy'
  | 'other';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Profile {
  id: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  role: UserRole;
  defaultPhone?: string;
  defaultWhatsapp?: string;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface ReportPhoto {
  id: string;
  reportId: string;
  /** En DEMO puede ser URI local o clave de asset; en Supabase será storage_path/URL firmada. */
  uri: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ReportContact {
  reportId: string;
  contactName: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
}

export interface PetReport {
  id: string;
  ownerId: string;
  reportType: ReportType;
  status: ReportStatus;
  moderationStatus: ModerationStatus;
  petName?: string;
  species: Species;
  breed?: string;
  ageApprox?: string;
  size: PetSize;
  sex: PetSex;
  color: string;
  distinctiveMarks?: string;
  hasCollar: boolean;
  collarDescription?: string;
  hasIdTag: boolean;
  respondsTo?: string;
  description: string;
  circumstances?: string;
  additionalInfo?: string;
  /**
   * Coordenada aproximada generada y persistida UNA sola vez al crear el reporte.
   * Nunca se recalcula al consultar para evitar inferir el domicilio real.
   */
  publicLocation: Coordinates;
  /** Privada: solo visible para el dueño y cálculos del servidor. */
  exactLocation?: Coordinates;
  approxArea: string;
  /** Distancia precalculada en metros (en Fase 4 vendrá de PostGIS). */
  distanceMeters?: number;
  eventAt: string;
  photos: ReportPhoto[];
  sightingsCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  isDemo: boolean;
}

export interface Sighting {
  id: string;
  petReportId: string;
  reporterId: string;
  reporterName: string;
  location: Coordinates;
  approxArea: string;
  sightedAt: string;
  description: string;
  observations?: string;
  photoUri?: string;
  moderationStatus: 'visible' | 'hidden';
  createdAt: string;
  isDemo: boolean;
}

export interface UserLocation {
  id: string;
  userId: string;
  source: LocationSource;
  label: string;
  location: Coordinates;
  radiusKm: AlertRadiusKm;
  speciesDog: boolean;
  speciesCat: boolean;
  speciesOther: boolean;
  isActive: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  alertsEnabled: boolean;
  defaultRadiusKm: AlertRadiusKm;
  defaultSpeciesDog: boolean;
  defaultSpeciesCat: boolean;
  defaultSpeciesOther: boolean;
  sightingAlerts: boolean;
  updatedAt: string;
}

export interface ContentReport {
  id: string;
  reporterId: string;
  targetType: 'pet_report' | 'sighting';
  targetId: string;
  reason: ModerationReason;
  details?: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  createdAt: string;
}

/**
 * Representación de un borrador local almacenado en AsyncStorage.
 * Las fotos se guardan en el sistema de archivos local (expo-file-system) y aquí
 * únicamente se persisten sus URIs (nunca Base64).
 */
export interface LostReportDraft {
  step: 0 | 1 | 2 | 3;
  updatedAt: string;
  petName: string;
  species: Species;
  breed: string;
  ageApprox: string;
  size: PetSize;
  sex: PetSex;
  color: string;
  distinctiveMarks: string;
  hasCollar: boolean;
  collarDescription: string;
  hasIdTag: boolean;
  respondsTo: string;
  photoUris: string[];
  approxArea: string;
  location: Coordinates;
  eventDate: string;
  eventTime: string;
  lastSeenNote: string;
  circumstances: string;
  additionalInfo: string;
  contactName: string;
  phone: string;
  whatsapp: string;
  email: string;
}

export type FeedFilterCategory =
  | 'all'
  | 'lost'
  | 'found'
  | 'sightings'
  | 'dog'
  | 'cat'
  | 'other';

export interface FeedItem {
  id: string;
  kind: 'report' | 'sighting';
  report: PetReport;
  sighting?: Sighting;
  sortDate: string;
}

export interface CreatePetReportInput {
  reportType: ReportType;
  petName?: string;
  species: Species;
  breed?: string;
  ageApprox?: string;
  size: PetSize;
  sex: PetSex;
  color: string;
  distinctiveMarks?: string;
  hasCollar: boolean;
  collarDescription?: string;
  hasIdTag: boolean;
  respondsTo?: string;
  description: string;
  circumstances?: string;
  additionalInfo?: string;
  exactLocation: Coordinates;
  approxArea: string;
  eventAt: string;
  photoUris: string[];
  contact: Omit<ReportContact, 'reportId'>;
}

export interface CreateSightingInput {
  petReportId: string;
  location: Coordinates;
  approxArea: string;
  sightedAt: string;
  description: string;
  observations?: string;
  photoUri?: string;
}
