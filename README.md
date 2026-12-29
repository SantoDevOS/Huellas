# Huellas 🐾

Aplicación móvil comunitaria multiplataforma (iOS y Android) para facilitar la búsqueda y recuperación de mascotas perdidas mediante un muro colaborativo, mapa interactivo y **alertas geolocalizadas en tiempo real** con PostgreSQL + PostGIS y Expo Push Notifications.

> Construido con foco en **privacidad desde el diseño**, **arquitectura modular** y **experiencia calmada** para personas atravesando la pérdida de su mascota.

---

## ✨ Funcionalidades implementadas

- **Autenticación y perfiles:** registro, inicio/cierre de sesión, recuperación de contraseña y edición de perfil con **tokens JWT cifrados en `expo-secure-store`** (adaptador con fragmentación de 1800 bytes para evitar límites de Android Keystore).
- **Muro comunitario:** publicaciones de mascotas perdidas, encontradas y avistamientos; filtros por categoría/especie; pull-to-refresh; skeletons de carga; estados vacíos/error y compartir mediante enlace (`huellas://report/:id`).
- **Reporte de mascota perdida ("¡PERDÍ A MI MASCOTA!"):** wizard en 4 pasos (*Animal → Lugar y fecha → Contacto → Vista previa*), validaciones con **Zod**, **borradores locales automáticos** en `AsyncStorage` con URIs de fotos en `expo-file-system` (sin Base64), recuperación de fotos ante cierre de cámara (`getPendingResultAsync`) y compresión JPEG a máx. `1280 px` antes de subir.
- **Mapa interactivo gratuito:** **OpenStreetMap + Leaflet (`react-native-webview`)** sin API keys ni tarjetas de Google Cloud; marcadores rojo (perdido), verde (encontrado) y amarillo (avistamiento); círculo de radio (`1 / 3 / 5 / 10 km`); GPS en primer plano (`expo-location`) y búsqueda de direcciones (geocodificador nativo + fallback Nominatim).
- **Consultas geoespaciales reales (PostGIS):** `ST_DWithin` sobre índices `GiST` calculando distancias reales en metros en el servidor (redondeadas a múltiplos de `50 m` para evitar triangulación).
- **Alertas push geolocalizadas:** cada usuario configura **zonas de interés** independientes (cada una con su radio `1/3/5/10 km` y especies), disparo automático vía triggers `pg_net` + **Supabase Vault** hacia Edge Functions (`dispatch-pet-alert`, `dispatch-sighting-alert`, `check-push-receipts`), envío en lotes de 100 a **Expo Push Service / FCM v1**, deduplicación garantizada en BD y limpieza automática de tokens `DeviceNotRegistered`.
- **Avistamientos, guardados y moderación:** reporte de avistamientos asociados al aviso original, guardado de publicaciones, borrado lógico (`deleted_at`), edición de reportes, cambio a *Encontrado / Cerrado* y sistema de denuncias (`content_reports`).

---

## 🏗️ Arquitectura

```mermaid
flowchart TD
    App["App Móvil (Expo + React Native + TypeScript)"]
    Auth["Supabase Auth (JWT)"]
    Storage["Supabase Storage (pet-photos, 5 MB)"]
    API["PostgREST / RPC seguras"]
    DB[("PostgreSQL + PostGIS (GiST + RLS)")]
    Vault["Supabase Vault + pg_net Triggers"]
    EF["Edge Functions (dispatch / receipts)"]
    ExpoPush["Expo Push Service"]
    FCM["FCM v1 (Android) / APNs (iOS)"]

    App --> Auth
    App --> Storage
    App --> API
    API --> DB
    DB --> Vault
    Vault --> EF
    EF --> DB
    EF --> ExpoPush
    ExpoPush --> FCM
    FCM --> App
```

### Organización del proyecto
```text
app/                # Rutas y pantallas (Expo Router)
src/
  components/       # UI reutilizable (ui/, layout/, domain/)
  constants/        # Radios, especies, configuración
  data/demo/        # Datos DEMO aislados (isDemo: true)
  features/         # AuthContext, React Query hooks, Push notifications
  lib/              # Supabase client, env, geo, location, drafts, storage
  services/         # Contratos + adaptadores intercambiables (demo/ y supabase/)
  theme/tokens.ts   # Paleta de colores, tipografía, espaciados y sombras
  types/domain.ts   # Modelos alineados 1:1 con PostgreSQL
supabase/
  migrations/       # SQL versionado (001 a 008)
  functions/        # Edge Functions Deno (alertas y recibos)
  tests/            # Scripts SQL de verificación de RLS
docs/               # Documentación de BD y Edge Functions
```

---

## 🔐 Privacidad y seguridad desde el diseño

- **RLS en 12/12 tablas + `GRANT` mínimo:** doble capa de autorización PostgreSQL.
- **Ubicación aproximada fija:** `create_pet_report` genera `public_location` (desplazamiento de `110–190 m` con `ST_Project`) **una sola vez al crear el reporte**, nunca en cada lectura. `exact_location` no es accesible desde el cliente público (`public_pet_reports`).
- **Contactos aislados:** `report_contacts` no tiene `SELECT` público; `get_report_contact` exige sesión, audita en `contact_access_logs` y limita a **15 reportes distintos por hora**.
- **Sin rastreo en segundo plano:** solo GPS en primer plano y zonas de interés elegidas manualmente.
- **Anti-duplicados push:** índices únicos parciales en `notifications`.
- **Anti-spam y secretos:** rate limit server-side en reportes (`5/24 h`) y avistamientos (`10/h`); `WEBHOOK_SECRET` almacenado en **Supabase Vault** y verificado con comparación en tiempo constante; `.env` y `google-services.json` excluidos de Git.

Más detalle en [docs/database.md](docs/database.md) y [docs/edge-functions.md](docs/edge-functions.md).

---

## 🚀 Instalación y ejecución local

> En Windows PowerShell con política de scripts restringida, usá `npm.cmd` y `npx.cmd`.

1. **Clonar e instalar dependencias**
   ```bash
   git clone https://github.com/SantoDevOS/Huellas.git
   cd Huellas
   npm install
   ```

2. **Configurar variables de entorno**
   Copiá `.env.example` a `.env` y completá con tu proyecto de Supabase:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=tu_publishable_o_anon_key
   EXPO_PUBLIC_USE_DEMO=false
   ```
   *(Podés poner `EXPO_PUBLIC_USE_DEMO=true` para recorrer la interfaz sin backend.)*

3. **Aplicar migraciones y Edge Functions en Supabase**
   - Ejecutá en orden `supabase/migrations/001_*.sql` hasta `008_*.sql` en el SQL Editor.
   - Cargá `huellas_webhook_secret` en Supabase Vault y desplegá las funciones siguiendo [docs/edge-functions.md](docs/edge-functions.md).

4. **Ejecutar la app**
   ```bash
   npm run web                      # Vista previa en navegador
   npx expo start --dev-client      # Celular físico con Development Build (push real)
   ```

5. **Compilar APK de desarrollo (Android)**
   - Configurá tus credenciales **FCM v1** en Expo (`Credentials`) y subí `google-services.json` como variable secreta de tipo archivo llamada `GOOGLE_SERVICES_JSON`.
   - Ejecutá:
     ```bash
     npx eas-cli@latest build --profile development --platform android
     ```

---

## 🧪 Scripts de calidad

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # ESLint
npm run format      # Prettier
npx expo-doctor     # Diagnóstico de configuración y dependencias Expo
```

---

## 📸 Capturas de pantalla

*(Próximamente: agregá tus capturas en `docs/screenshots/` y enlazalas aquí para completar el portfolio.)*

---

## 🗺️ Próximas mejoras planificadas

- Programar un cron (`pg_cron` o externo) para invocar periódicamente `check-push-receipts`.
- Rotar `WEBHOOK_SECRET` y reactivar *Confirm email* en Supabase Auth configurando *Site URL* / *Redirect URLs* para producción.
- Expansión progresiva automática del radio si un reporte no recibe avistamientos tras varias horas.
- Política automática de purga física (registros + archivos en Storage) tras el período de retención para reportes con `deleted_at`.
- Landing web mínima con Open Graph y Universal/App Links para compartir reportes con vista previa enriquecida.
- Suite de pruebas automatizadas (unitarias para validaciones/formatters y E2E con Maestro).
- Panel web de moderación para roles `moderator`/`admin`.
