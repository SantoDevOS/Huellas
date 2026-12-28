import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Configuración dinámica de Expo.
 *
 * Lee la configuración base desde `app.json` y resuelve `googleServicesFile`
 * desde la variable de entorno de tipo archivo `GOOGLE_SERVICES_JSON` en EAS Build
 * (manteniendo `google-services.json` fuera de Git por buena práctica).
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'Huellas',
  slug: config.slug ?? 'huellas',
  android: {
    ...config.android,
    googleServicesFile:
      process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
  },
});
