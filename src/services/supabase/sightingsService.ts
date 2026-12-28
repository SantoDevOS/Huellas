import { getPublicPhotoUrl, uploadCompressedPetPhoto } from '@/lib/storageUpload';
import { supabase } from '@/lib/supabase';
import type { SightingsService } from '@/services/contracts';
import type { Sighting } from '@/types/domain';

interface PublicSightingRow {
  id: string;
  pet_report_id: string;
  reporter_first_name: string;
  lat: number;
  lng: number;
  approx_area: string;
  sighted_at: string;
  description: string;
  observations: string | null;
  photo_path: string | null;
  moderation_status: 'visible' | 'hidden';
  is_demo: boolean;
  created_at: string;
}

function mapSightingRow(row: PublicSightingRow): Sighting {
  return {
    id: row.id,
    petReportId: row.pet_report_id,
    reporterId: '',
    reporterName: row.reporter_first_name,
    location: {
      latitude: row.lat,
      longitude: row.lng,
    },
    approxArea: row.approx_area,
    sightedAt: row.sighted_at,
    description: row.description,
    observations: row.observations ?? undefined,
    photoUri: row.photo_path ? getPublicPhotoUrl(row.photo_path) : undefined,
    moderationStatus: row.moderation_status,
    createdAt: row.created_at,
    isDemo: row.is_demo,
  };
}

export const supabaseSightingsService: SightingsService = {
  async listAllSightings() {
    const { data, error } = await supabase
      .from('public_sightings')
      .select('*')
      .order('sighted_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as PublicSightingRow[]).map(mapSightingRow);
  },

  async listNearbySightings(center, radiusKm) {
    const { data, error } = await supabase.rpc('list_nearby_sightings', {
      p_lat: center.latitude,
      p_lng: center.longitude,
      p_radius_km: radiusKm,
    });

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as PublicSightingRow[]).map(mapSightingRow);
  },

  async listByReportId(reportId: string) {
    const { data, error } = await supabase
      .from('public_sightings')
      .select('*')
      .eq('pet_report_id', reportId)
      .order('sighted_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as PublicSightingRow[]).map(mapSightingRow);
  },

  async createSighting(reporter, input) {
    let photoPath: string | null = null;
    if (input.photoUri) {
      const uploaded = await uploadCompressedPetPhoto(
        reporter.id,
        `sighting_${input.petReportId}`,
        input.photoUri,
      );
      photoPath = uploaded.storagePath;
    }

    const { data: sightingId, error } = await supabase.rpc('create_sighting', {
      p_pet_report_id: input.petReportId,
      p_lat: input.location.latitude,
      p_lng: input.location.longitude,
      p_approx_area: input.approxArea,
      p_description: input.description,
      p_sighted_at: input.sightedAt,
      p_observations: input.observations ?? null,
      p_photo_path: photoPath,
    });

    if (error || !sightingId) {
      throw new Error(error?.message || 'No pudimos registrar el avistamiento.');
    }

    return {
      id: String(sightingId),
      petReportId: input.petReportId,
      reporterId: reporter.id,
      reporterName: reporter.fullName.split(' ')[0] ?? reporter.fullName,
      location: input.location,
      approxArea: input.approxArea,
      sightedAt: input.sightedAt,
      description: input.description,
      observations: input.observations,
      photoUri: photoPath ? getPublicPhotoUrl(photoPath) : undefined,
      moderationStatus: 'visible',
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
  },
};
