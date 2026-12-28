import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthContext';
import { services } from '@/services';
import type {
  Coordinates,
  CreatePetReportInput,
  CreateSightingInput,
  FeedFilterCategory,
  NotificationPreferences,
  PetReport,
  ReportStatus,
  UserLocation,
} from '@/types/domain';

export const queryKeys = {
  reports: (filter?: FeedFilterCategory) => ['reports', filter ?? 'all'] as const,
  nearbyReports: (center: Coordinates | null, radiusKm: number, filter?: FeedFilterCategory) =>
    [
      'reports',
      'nearby',
      center ? `${center.latitude.toFixed(3)},${center.longitude.toFixed(3)}` : 'none',
      radiusKm,
      filter ?? 'all',
    ] as const,
  myReports: (ownerId?: string) => ['reports', 'owner', ownerId ?? 'none'] as const,
  reportDetail: (id: string) => ['report', id] as const,
  reportSightings: (reportId: string) => ['sightings', 'report', reportId] as const,
  allSightings: ['sightings', 'all'] as const,
  nearbySightings: (center: Coordinates | null, radiusKm: number) =>
    [
      'sightings',
      'nearby',
      center ? `${center.latitude.toFixed(3)},${center.longitude.toFixed(3)}` : 'none',
      radiusKm,
    ] as const,
  savedIds: (userId?: string) => ['saved', userId ?? 'anon'] as const,
  notifPrefs: (userId?: string) => ['notifPrefs', userId ?? 'anon'] as const,
  userLocations: (userId?: string) => ['userLocations', userId ?? 'anon'] as const,
};

export function useReportsList(filter?: FeedFilterCategory) {
  return useQuery({
    queryKey: queryKeys.reports(filter),
    queryFn: () => services.reports.listReports({ filter }),
  });
}

export function useNearbyReports(
  center: Coordinates | null,
  radiusKm: number,
  filter?: FeedFilterCategory,
) {
  return useQuery({
    queryKey: queryKeys.nearbyReports(center, radiusKm, filter),
    queryFn: () =>
      services.reports.listNearbyReports({
        center: center!,
        radiusKm,
        filter,
      }),
    enabled: Boolean(center),
  });
}

export function useNearbySightings(center: Coordinates | null, radiusKm: number) {
  return useQuery({
    queryKey: queryKeys.nearbySightings(center, radiusKm),
    queryFn: () => services.sightings.listNearbySightings(center!, radiusKm),
    enabled: Boolean(center),
  });
}

export function useMyReports() {
  const { user } = useAuth();
  return useQuery({
    queryKey: queryKeys.myReports(user?.id),
    queryFn: () => services.reports.listReports({ ownerId: user?.id }),
    enabled: Boolean(user?.id),
  });
}

export function useReportDetail(id: string) {
  return useQuery({
    queryKey: queryKeys.reportDetail(id),
    queryFn: () => services.reports.getReportById(id),
    enabled: Boolean(id),
  });
}

export function useReportSightings(reportId: string) {
  return useQuery({
    queryKey: queryKeys.reportSightings(reportId),
    queryFn: () => services.sightings.listByReportId(reportId),
    enabled: Boolean(reportId),
  });
}

export function useAllSightings() {
  return useQuery({
    queryKey: queryKeys.allSightings,
    queryFn: () => services.sightings.listAllSightings(),
  });
}

export function useSavedIds() {
  const { user } = useAuth();
  const userId = user?.id ?? 'anon';
  return useQuery({
    queryKey: queryKeys.savedIds(userId),
    queryFn: () => services.saved.listSavedIds(userId),
  });
}

export function useToggleSaved() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user?.id ?? 'anon';

  return useMutation({
    mutationFn: (reportId: string) => services.saved.toggleSaved(userId, reportId),
    onSuccess: (nextIds) => {
      qc.setQueryData(queryKeys.savedIds(userId), nextIds);
    },
  });
}

export function useCreateReport() {
  const { user } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: CreatePetReportInput) => {
      if (!user) throw new Error('Necesitás iniciar sesión para publicar un reporte.');
      return services.reports.createReport(user.id, input);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useUpdateReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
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
      >;
    }) => services.reports.updateReport(id, patch),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['reports'] });
      qc.setQueryData(queryKeys.reportDetail(updated.id), updated);
    },
  });
}

export function useUpdateReportStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReportStatus }) =>
      services.reports.updateStatus(id, status),
    onSuccess: (updated) => {
      qc.invalidateQueries({ queryKey: ['reports'] });
      qc.setQueryData(queryKeys.reportDetail(updated.id), updated);
    },
  });
}

export function useSoftDeleteReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => services.reports.softDeleteReport(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useCreateSighting() {
  const { user } = useAuth();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateSightingInput) => {
      if (!user) throw new Error('Necesitás iniciar sesión para informar un avistamiento.');
      return services.sightings.createSighting(user, input);
    },
    onSuccess: (_sighting, vars) => {
      qc.invalidateQueries({ queryKey: queryKeys.allSightings });
      qc.invalidateQueries({ queryKey: queryKeys.reportSightings(vars.petReportId) });
      qc.invalidateQueries({ queryKey: queryKeys.reportDetail(vars.petReportId) });
      qc.invalidateQueries({ queryKey: ['reports'] });
    },
  });
}

export function useNotificationPrefs() {
  const { user } = useAuth();
  const userId = user?.id ?? 'anon';
  return useQuery({
    queryKey: queryKeys.notifPrefs(userId),
    queryFn: () => services.settings.getNotificationPreferences(userId),
    enabled: Boolean(user?.id),
  });
}

export function useUpdateNotificationPrefs() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user?.id ?? 'anon';
  return useMutation({
    mutationFn: (patch: Partial<Omit<NotificationPreferences, 'userId' | 'updatedAt'>>) =>
      services.settings.updateNotificationPreferences(userId, patch),
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.notifPrefs(userId), updated);
    },
  });
}

export function useUserLocations() {
  const { user } = useAuth();
  const userId = user?.id ?? 'anon';
  return useQuery({
    queryKey: queryKeys.userLocations(userId),
    queryFn: () => services.settings.listUserLocations(userId),
    enabled: Boolean(user?.id),
  });
}

export function useSaveUserLocation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user?.id ?? 'anon';
  return useMutation({
    mutationFn: (
      loc: Omit<UserLocation, 'id' | 'createdAt' | 'updatedAt' | 'userId'> & { id?: string },
    ) => services.settings.saveUserLocation({ ...loc, userId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.userLocations(userId) });
    },
  });
}

export function useDeleteUserLocation() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const userId = user?.id ?? 'anon';
  return useMutation({
    mutationFn: (id: string) => services.settings.deleteUserLocation(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.userLocations(userId) });
    },
  });
}
