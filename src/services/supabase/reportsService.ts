import { getPublicPhotoUrl, uploadCompressedPetPhoto } from '@/lib/storageUpload';
import { supabase } from '@/lib/supabase';
import type { ReportsService } from '@/services/contracts';
import type {
  ModerationStatus,
  PetReport,
  PetSex,
  PetSize,
  ReportContact,
  ReportPhoto,
  ReportStatus,
  ReportType,
  Species,
} from '@/types/domain';

interface PublicPetReportRow {
  id: string;
  owner_id: string;
  report_type: ReportType;
  status: ReportStatus;
  moderation_status: ModerationStatus;
  pet_name: string | null;
  species: Species;
  breed: string | null;
  age_approx: string | null;
  size: PetSize;
  sex: PetSex;
  color: string;
  distinctive_marks: string | null;
  has_collar: boolean;
  collar_description: string | null;
  has_id_tag: boolean;
  responds_to: string | null;
  description: string;
  circumstances: string | null;
  additional_info: string | null;
  public_lat: number;
  public_lng: number;
  approx_area: string;
  event_at: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  sightings_count: number;
  distance_meters?: number;
}

interface PhotoRow {
  id: string;
  report_id: string;
  storage_path: string;
  is_primary: boolean;
  sort_order: number;
}

function mapReportRow(row: PublicPetReportRow, photos: ReportPhoto[]): PetReport {
  return {
    id: row.id,
    ownerId: row.owner_id,
    reportType: row.report_type,
    status: row.status,
    moderationStatus: row.moderation_status,
    petName: row.pet_name ?? undefined,
    species: row.species,
    breed: row.breed ?? undefined,
    ageApprox: row.age_approx ?? undefined,
    size: row.size,
    sex: row.sex,
    color: row.color,
    distinctiveMarks: row.distinctive_marks ?? undefined,
    hasCollar: row.has_collar,
    collarDescription: row.collar_description ?? undefined,
    hasIdTag: row.has_id_tag,
    respondsTo: row.responds_to ?? undefined,
    description: row.description,
    circumstances: row.circumstances ?? undefined,
    additionalInfo: row.additional_info ?? undefined,
    publicLocation: {
      latitude: row.public_lat,
      longitude: row.public_lng,
    },
    approxArea: row.approx_area,
    distanceMeters:
      row.distance_meters !== undefined && row.distance_meters !== null
        ? Number(row.distance_meters)
        : undefined,
    eventAt: row.event_at,
    photos,
    sightingsCount: row.sightings_count ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isDemo: row.is_demo,
  };
}

async function fetchPhotosByReportIds(reportIds: string[]): Promise<Map<string, ReportPhoto[]>> {
  const map = new Map<string, ReportPhoto[]>();
  if (reportIds.length === 0) return map;

  const { data, error } = await supabase
    .from('report_photos')
    .select('id, report_id, storage_path, is_primary, sort_order')
    .in('report_id', reportIds)
    .order('sort_order', { ascending: true });

  if (error || !data) return map;

  (data as PhotoRow[]).forEach((row) => {
    const existing = map.get(row.report_id) ?? [];
    existing.push({
      id: row.id,
      reportId: row.report_id,
      uri: getPublicPhotoUrl(row.storage_path),
      isPrimary: row.is_primary,
      sortOrder: row.sort_order,
    });
    map.set(row.report_id, existing);
  });

  return map;
}

export const supabaseReportsService: ReportsService = {
  async listReports(options) {
    let query = supabase
      .from('public_pet_reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (options?.ownerId) {
      query = query.eq('owner_id', options.ownerId);
    }

    const filter = options?.filter ?? 'all';
    if (filter === 'lost') {
      query = query.eq('report_type', 'lost').neq('status', 'reunited');
    } else if (filter === 'found') {
      query = query.or('report_type.eq.found,status.eq.reunited');
    } else if (filter === 'dog' || filter === 'cat' || filter === 'other') {
      query = query.eq('species', filter);
    }

    const { data, error } = await query;
    if (error) {
      throw new Error(error.message);
    }

    const rows = (data ?? []) as PublicPetReportRow[];
    const photosMap = await fetchPhotosByReportIds(rows.map((r) => r.id));

    return rows.map((row) => mapReportRow(row, photosMap.get(row.id) ?? []));
  },

  async listNearbyReports(options) {
    const filter = options.filter ?? 'all';
    const reportType =
      filter === 'lost' ? 'lost' : filter === 'found' ? 'found' : null;
    const species =
      filter === 'dog' || filter === 'cat' || filter === 'other' ? filter : null;

    const { data, error } = await supabase.rpc('list_nearby_pet_reports', {
      p_lat: options.center.latitude,
      p_lng: options.center.longitude,
      p_radius_km: options.radiusKm,
      p_report_type: reportType,
      p_species: species,
    });

    if (error) {
      throw new Error(error.message);
    }

    const rows = (data ?? []) as PublicPetReportRow[];
    const photosMap = await fetchPhotosByReportIds(rows.map((r) => r.id));

    return rows.map((row) => mapReportRow(row, photosMap.get(row.id) ?? []));
  },

  async getReportById(id: string) {
    const { data, error } = await supabase
      .from('public_pet_reports')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) return null;

    const photosMap = await fetchPhotosByReportIds([id]);
    return mapReportRow(data as PublicPetReportRow, photosMap.get(id) ?? []);
  },

  async getReportContact(reportId: string): Promise<ReportContact | null> {
    const { data, error } = await supabase.rpc('get_report_contact', {
      p_report_id: reportId,
    });

    if (error) {
      throw new Error(error.message);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return null;

    return {
      reportId: row.report_id,
      contactName: row.contact_name,
      phone: row.phone ?? undefined,
      whatsapp: row.whatsapp ?? undefined,
      email: row.email ?? undefined,
    };
  },

  async createReport(ownerId, input) {
    const { data: reportId, error } = await supabase.rpc('create_pet_report', {
      p_report_type: input.reportType,
      p_species: input.species,
      p_size: input.size,
      p_sex: input.sex,
      p_color: input.color,
      p_description: input.description,
      p_approx_area: input.approxArea,
      p_exact_lat: input.exactLocation.latitude,
      p_exact_lng: input.exactLocation.longitude,
      p_event_at: input.eventAt,
      p_contact_name: input.contact.contactName,
      p_contact_phone: input.contact.phone ?? null,
      p_contact_whatsapp: input.contact.whatsapp ?? null,
      p_contact_email: input.contact.email ?? null,
      p_pet_name: input.petName ?? null,
      p_breed: input.breed ?? null,
      p_age_approx: input.ageApprox ?? null,
      p_distinctive_marks: input.distinctiveMarks ?? null,
      p_has_collar: input.hasCollar,
      p_collar_description: input.collarDescription ?? null,
      p_has_id_tag: input.hasIdTag,
      p_responds_to: input.respondsTo ?? null,
      p_circumstances: input.circumstances ?? null,
      p_additional_info: input.additionalInfo ?? null,
    });

    if (error || !reportId) {
      throw new Error(error?.message || 'No pudimos crear el reporte.');
    }

    // Subir fotos comprimidas y registrar únicamente sus paths
    if (input.photoUris.length > 0) {
      for (let idx = 0; idx < input.photoUris.length; idx += 1) {
        const uri = input.photoUris[idx];
        const uploaded = await uploadCompressedPetPhoto(ownerId, String(reportId), uri);
        const { error: photoInsertError } = await supabase.from('report_photos').insert({
          report_id: String(reportId),
          storage_path: uploaded.storagePath,
          is_primary: idx === 0,
          sort_order: idx,
        });
        if (photoInsertError) {
          throw new Error(`No pudimos vincular la fotografía al reporte: ${photoInsertError.message}`);
        }
      }
    }

    const created = await supabaseReportsService.getReportById(String(reportId));
    if (!created) {
      throw new Error('El reporte se creó, pero no pudimos recargarlo.');
    }
    return created;
  },

  async updateReport(id, patch) {
    const dbPatch: Record<string, unknown> = {};
    if (patch.petName !== undefined) dbPatch.pet_name = patch.petName || null;
    if (patch.breed !== undefined) dbPatch.breed = patch.breed || null;
    if (patch.color !== undefined) dbPatch.color = patch.color;
    if (patch.size !== undefined) dbPatch.size = patch.size;
    if (patch.sex !== undefined) dbPatch.sex = patch.sex;
    if (patch.ageApprox !== undefined) dbPatch.age_approx = patch.ageApprox || null;
    if (patch.distinctiveMarks !== undefined) {
      dbPatch.distinctive_marks = patch.distinctiveMarks || null;
    }
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.circumstances !== undefined) dbPatch.circumstances = patch.circumstances || null;
    if (patch.additionalInfo !== undefined) {
      dbPatch.additional_info = patch.additionalInfo || null;
    }
    if (patch.approxArea !== undefined) dbPatch.approx_area = patch.approxArea;
    if (patch.hasCollar !== undefined) dbPatch.has_collar = patch.hasCollar;
    if (patch.collarDescription !== undefined) {
      dbPatch.collar_description = patch.collarDescription || null;
    }
    if (patch.hasIdTag !== undefined) dbPatch.has_id_tag = patch.hasIdTag;
    if (patch.respondsTo !== undefined) dbPatch.responds_to = patch.respondsTo || null;

    const { error } = await supabase.from('pet_reports').update(dbPatch).eq('id', id);
    if (error) {
      throw new Error(error.message);
    }

    const updated = await supabaseReportsService.getReportById(id);
    if (!updated) throw new Error('No se pudo recargar el reporte actualizado.');
    return updated;
  },

  async updateStatus(id, status) {
    const { error } = await supabase.from('pet_reports').update({ status }).eq('id', id);
    if (error) {
      throw new Error(error.message);
    }

    const updated = await supabaseReportsService.getReportById(id);
    if (!updated) throw new Error('No se pudo recargar el reporte.');
    return updated;
  },

  async softDeleteReport(id) {
    const { error } = await supabase.rpc('soft_delete_pet_report', { p_report_id: id });
    if (error) {
      throw new Error(error.message);
    }
  },
};
