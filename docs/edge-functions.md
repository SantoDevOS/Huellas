# Edge Functions de Alertas Push — Huellas

Las 3 funciones viven en `supabase/functions/` y comparten utilidades en `_shared/expoPush.ts`.

## Funciones
1. **`dispatch-pet-alert`**: se dispara al insertar un nuevo `pet_reports` (`report_type = 'lost'`). Busca vecinos dentro del radio configurado por cada zona usando PostGIS (`find_lost_pet_alert_recipients`), reserva filas en `notifications` (anti-duplicados), envía en lotes de hasta **100** a Expo Push Service y desactiva tokens con `DeviceNotRegistered`.
2. **`dispatch-sighting-alert`**: se dispara al insertar un nuevo `sightings`. Avisa al dueño del reporte original si `sighting_alerts = true`.
3. **`check-push-receipts`**: verifica los *receipts* asincrónicos de Expo para los envíos con más de 5 minutos, marca `delivered` o desactiva tokens muertos (`DeviceNotRegistered`).

## Secretos requeridos (en Supabase → Edge Functions → Secrets)
- `WEBHOOK_SECRET`: cadena aleatoria larga que usarán los Database Webhooks en el header `x-webhook-secret` (**no** va en la app móvil ni en Git).
- `EXPO_ACCESS_TOKEN` *(opcional)*: solo si activás *Enhanced Push Security* en tu cuenta de Expo.
- *(Supabase inyecta automáticamente `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`.)*

## Despliegue rápido con Supabase CLI
```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref pezulgccjeginpuirafe
npx.cmd supabase secrets set WEBHOOK_SECRET=TU_SECRETO_LARGO_AQUI
npx.cmd supabase functions deploy dispatch-pet-alert --no-verify-jwt
npx.cmd supabase functions deploy dispatch-sighting-alert --no-verify-jwt
npx.cmd supabase functions deploy check-push-receipts --no-verify-jwt
```
*(Usamos `--no-verify-jwt` porque la autenticación del webhook la validamos nosotros con `x-webhook-secret` en tiempo constante — *fail-closed*.)*

## Webhooks en Supabase Dashboard (Database → Webhooks)
1. **`on_lost_pet_insert`**
   - Tabla: `public.pet_reports`, evento: `INSERT`
   - Tipo: Supabase Edge Function → `dispatch-pet-alert`
   - Header HTTP: `x-webhook-secret: <TU_SECRETO>`
2. **`on_sighting_insert`**
   - Tabla: `public.sightings`, evento: `INSERT`
   - Tipo: Supabase Edge Function → `dispatch-sighting-alert`
   - Header HTTP: `x-webhook-secret: <TU_SECRETO>`
