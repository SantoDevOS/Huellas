import { demoAuthService } from './demo/authService';
import { demoModerationService } from './demo/moderationService';
import { demoReportsService } from './demo/reportsService';
import { demoSavedReportsService } from './demo/savedService';
import { demoSettingsService } from './demo/settingsService';
import { demoSightingsService } from './demo/sightingsService';

/**
 * Punto único de acceso a servicios.
 *
 * En la Fase 3, una vez configurado Supabase, aquí alternaremos entre
 * las implementaciones `demo/*` y `supabase/*` sin tocar las pantallas.
 */
export const services = {
  auth: demoAuthService,
  reports: demoReportsService,
  sightings: demoSightingsService,
  saved: demoSavedReportsService,
  settings: demoSettingsService,
  moderation: demoModerationService,
};
