import { env } from '@/lib/env';

import { demoAuthService } from './demo/authService';
import { demoModerationService } from './demo/moderationService';
import { demoReportsService } from './demo/reportsService';
import { demoSavedReportsService } from './demo/savedService';
import { demoSettingsService } from './demo/settingsService';
import { demoSightingsService } from './demo/sightingsService';
import { supabaseAuthService } from './supabase/authService';
import { supabaseModerationService } from './supabase/moderationService';
import { supabaseReportsService } from './supabase/reportsService';
import { supabaseSavedReportsService } from './supabase/savedService';
import { supabaseSettingsService } from './supabase/settingsService';
import { supabaseSightingsService } from './supabase/sightingsService';

/**
 * Punto único de acceso a servicios.
 *
 * Controlado por `EXPO_PUBLIC_USE_DEMO` en `.env`:
 * - `true`: usa datos y servicios DEMO locales.
 * - `false`: conecta 100% con Supabase (Auth, PostGIS, Storage y RLS).
 */
const useDemo = env.useDemoMode || !env.isSupabaseConfigured;

export const services = {
  auth: useDemo ? demoAuthService : supabaseAuthService,
  reports: useDemo ? demoReportsService : supabaseReportsService,
  sightings: useDemo ? demoSightingsService : supabaseSightingsService,
  saved: useDemo ? demoSavedReportsService : supabaseSavedReportsService,
  settings: useDemo ? demoSettingsService : supabaseSettingsService,
  moderation: useDemo ? demoModerationService : supabaseModerationService,
};
