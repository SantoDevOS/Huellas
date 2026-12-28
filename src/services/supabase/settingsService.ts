import { supabase } from '@/lib/supabase';
import type { SettingsService } from '@/services/contracts';
import type {
  AlertRadiusKm,
  LocationSource,
  NotificationPreferences,
  UserLocation,
} from '@/types/domain';

interface PrefsRow {
  user_id: string;
  alerts_enabled: boolean;
  default_radius_km: AlertRadiusKm;
  default_species_dog: boolean;
  default_species_cat: boolean;
  default_species_other: boolean;
  sighting_alerts: boolean;
  updated_at: string;
}

interface LocationRow {
  id: string;
  user_id: string;
  source: LocationSource;
  label: string;
  lat: number;
  lng: number;
  radius_km: AlertRadiusKm;
  species_dog: boolean;
  species_cat: boolean;
  species_other: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function mapPrefs(row: PrefsRow): NotificationPreferences {
  return {
    userId: row.user_id,
    alertsEnabled: row.alerts_enabled,
    defaultRadiusKm: row.default_radius_km,
    defaultSpeciesDog: row.default_species_dog,
    defaultSpeciesCat: row.default_species_cat,
    defaultSpeciesOther: row.default_species_other,
    sightingAlerts: row.sighting_alerts,
    updatedAt: row.updated_at,
  };
}

function mapLocation(row: LocationRow): UserLocation {
  return {
    id: row.id,
    userId: row.user_id,
    source: row.source,
    label: row.label,
    location: {
      latitude: row.lat,
      longitude: row.lng,
    },
    radiusKm: row.radius_km,
    speciesDog: row.species_dog,
    speciesCat: row.species_cat,
    speciesOther: row.species_other,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const supabaseSettingsService: SettingsService = {
  async getNotificationPreferences(userId) {
    if (!userId || userId === 'anon') {
      return {
        userId: 'anon',
        alertsEnabled: true,
        defaultRadiusKm: 1,
        defaultSpeciesDog: true,
        defaultSpeciesCat: true,
        defaultSpeciesOther: true,
        sightingAlerts: true,
        updatedAt: new Date().toISOString(),
      };
    }

    const { data, error } = await supabase
      .from('notification_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw new Error(error.message);

    if (!data) {
      return {
        userId,
        alertsEnabled: true,
        defaultRadiusKm: 1,
        defaultSpeciesDog: true,
        defaultSpeciesCat: true,
        defaultSpeciesOther: true,
        sightingAlerts: true,
        updatedAt: new Date().toISOString(),
      };
    }

    return mapPrefs(data as PrefsRow);
  },

  async updateNotificationPreferences(userId, patch) {
    const dbPatch: Record<string, unknown> = { user_id: userId };
    if (patch.alertsEnabled !== undefined) dbPatch.alerts_enabled = patch.alertsEnabled;
    if (patch.defaultRadiusKm !== undefined) {
      dbPatch.default_radius_km = patch.defaultRadiusKm;
    }
    if (patch.defaultSpeciesDog !== undefined) {
      dbPatch.default_species_dog = patch.defaultSpeciesDog;
    }
    if (patch.defaultSpeciesCat !== undefined) {
      dbPatch.default_species_cat = patch.defaultSpeciesCat;
    }
    if (patch.defaultSpeciesOther !== undefined) {
      dbPatch.default_species_other = patch.defaultSpeciesOther;
    }
    if (patch.sightingAlerts !== undefined) dbPatch.sighting_alerts = patch.sightingAlerts;

    const { data, error } = await supabase
      .from('notification_preferences')
      .upsert(dbPatch, { onConflict: 'user_id' })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No pudimos guardar tus preferencias.');
    }

    return mapPrefs(data as PrefsRow);
  },

  async listUserLocations(userId) {
    if (!userId || userId === 'anon') return [];

    const { data, error } = await supabase.rpc('get_my_user_locations');
    if (error) throw new Error(error.message);

    return ((data ?? []) as LocationRow[]).map(mapLocation);
  },

  async saveUserLocation(location) {
    const { data, error } = await supabase.rpc('upsert_user_location', {
      p_source: location.source,
      p_label: location.label,
      p_lat: location.location.latitude,
      p_lng: location.location.longitude,
      p_radius_km: location.radiusKm,
      p_species_dog: location.speciesDog,
      p_species_cat: location.speciesCat,
      p_species_other: location.speciesOther,
      p_is_active: location.isActive,
      p_id: location.id ?? null,
    });

    if (error) throw new Error(error.message);

    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new Error('No pudimos guardar la zona.');

    return mapLocation(row as LocationRow);
  },

  async deleteUserLocation(id) {
    const { error } = await supabase.from('user_locations').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },
};
