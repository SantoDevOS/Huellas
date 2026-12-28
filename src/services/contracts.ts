import type {
  ContentReport,
  Coordinates,
  CreatePetReportInput,
  CreateSightingInput,
  FeedFilterCategory,
  ModerationReason,
  NotificationPreferences,
  PetReport,
  Profile,
  ReportContact,
  ReportStatus,
  Sighting,
  UserLocation,
} from '@/types/domain';

/**
 * Contratos de servicio de Huellas.
 *
 * En la Fase 2 estos contratos se implementan con datos DEMO.
 * En la Fase 3 se crean implementaciones reales contra Supabase sin tocar las pantallas.
 */

export interface AuthService {
  getSessionProfile(): Promise<Profile | null>;
  signIn(email: string, password: string): Promise<Profile>;
  signUp(fullName: string, email: string, password: string): Promise<Profile>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  updateProfile(patch: Partial<Pick<Profile, 'fullName' | 'defaultPhone' | 'defaultWhatsapp' | 'avatarUrl'>>): Promise<Profile>;
}

export interface ReportsService {
  listReports(options?: { filter?: FeedFilterCategory; ownerId?: string }): Promise<PetReport[]>;
  listNearbyReports(options: {
    center: Coordinates;
    radiusKm: number;
    filter?: FeedFilterCategory;
  }): Promise<PetReport[]>;
  getReportById(id: string): Promise<PetReport | null>;
  getReportContact(reportId: string): Promise<ReportContact | null>;
  createReport(ownerId: string, input: CreatePetReportInput): Promise<PetReport>;
  updateReport(
    id: string,
    patch: Partial<
      Pick<
        PetReport,
        | 'petName'
        | 'breed'
        | 'color'
        | 'size'
        | 'sex'
        | 'ageApprox'
        | 'distinctiveMarks'
        | 'description'
        | 'circumstances'
        | 'additionalInfo'
        | 'approxArea'
        | 'hasCollar'
        | 'collarDescription'
        | 'hasIdTag'
        | 'respondsTo'
      >
    >,
  ): Promise<PetReport>;
  updateStatus(id: string, status: ReportStatus): Promise<PetReport>;
  softDeleteReport(id: string): Promise<void>;
}

export interface SightingsService {
  listAllSightings(): Promise<Sighting[]>;
  listNearbySightings(center: Coordinates, radiusKm: number): Promise<Sighting[]>;
  listByReportId(reportId: string): Promise<Sighting[]>;
  createSighting(reporter: Profile, input: CreateSightingInput): Promise<Sighting>;
}

export interface SavedReportsService {
  listSavedIds(userId: string): Promise<string[]>;
  toggleSaved(userId: string, reportId: string): Promise<string[]>;
}

export interface SettingsService {
  getNotificationPreferences(userId: string): Promise<NotificationPreferences>;
  updateNotificationPreferences(
    userId: string,
    patch: Partial<Omit<NotificationPreferences, 'userId' | 'updatedAt'>>,
  ): Promise<NotificationPreferences>;
  listUserLocations(userId: string): Promise<UserLocation[]>;
  saveUserLocation(location: Omit<UserLocation, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<UserLocation>;
  deleteUserLocation(id: string): Promise<void>;
}

export interface ModerationService {
  createContentReport(
    reporterId: string,
    targetType: 'pet_report' | 'sighting',
    targetId: string,
    reason: ModerationReason,
    details?: string,
  ): Promise<ContentReport>;
}
