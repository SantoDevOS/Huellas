-- =============================================================================
-- HUELLAS — Migración 001: Esquema inicial relacional + PostGIS
-- =============================================================================
-- Propósito:
--   Crear todas las tablas normalizadas, restricciones, claves foráneas,
--   índices geoespaciales (GiST), índices de unicidad anti-duplicados y
--   triggers de auditoría (updated_at).
--
-- Nota de seguridad:
--   Las políticas RLS (Row Level Security) y las funciones RPC protegidas
--   se aplican en el Hito 3.2 (`002_rls_and_rpcs.sql`). No cargar datos
--   reales de usuarios hasta completar la migración 002.
-- =============================================================================

-- 1. Extensiones requeridas
-- Instalamos PostGIS dentro del esquema `extensions` (estándar en Supabase).
create extension if not exists postgis with schema extensions;

-- 2. Función reutilizable para mantener `updated_at` al día automáticamente
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- 3. Perfiles de usuario (`profiles`)
-- Se vincula 1:1 con `auth.users` (gestionado por Supabase Auth).
-- Los datos privados del perfil se protegen mediante RLS en la migración 002.
-- =============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  default_phone text,
  default_whatsapp text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 4. Reportes de mascotas (`pet_reports`)
-- - Separa `report_type` ('lost' | 'found') de `status` del ciclo de vida.
-- - `exact_location`: coordenada privada (solo dueño y lógica del servidor).
-- - `public_location`: coordenada aproximada generada UNA sola vez al crear
--   el reporte (nunca se recalcula en lecturas para evitar triangulación).
-- - `deleted_at`: borrado lógico para historial y auditoría.
-- =============================================================================
create table if not exists public.pet_reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  report_type text not null check (report_type in ('lost', 'found')),
  status text not null default 'active'
    check (status in ('active', 'monitoring', 'reunited', 'closed')),
  moderation_status text not null default 'visible'
    check (moderation_status in ('visible', 'flagged', 'hidden')),

  -- Información del animal
  pet_name text,
  species text not null check (species in ('dog', 'cat', 'other')),
  breed text,
  age_approx text,
  size text not null check (size in ('small', 'medium', 'large')),
  sex text not null default 'unknown' check (sex in ('male', 'female', 'unknown')),
  color text not null check (char_length(trim(color)) >= 2),
  distinctive_marks text,
  has_collar boolean not null default false,
  collar_description text,
  has_id_tag boolean not null default false,
  responds_to text,

  -- Detalles del acontecimiento
  description text not null check (char_length(trim(description)) >= 5),
  circumstances text,
  additional_info text,

  -- Geolocalización (WGS84 / GPS — distancias reales en metros con geography)
  exact_location extensions.geography(Point, 4326) not null,
  public_location extensions.geography(Point, 4326) not null,
  approx_area text not null check (char_length(trim(approx_area)) >= 3),
  event_at timestamptz not null default now(),

  -- Control y auditoría
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger trg_pet_reports_updated_at
  before update on public.pet_reports
  for each row execute function public.set_updated_at();

-- Índices para consultas rápidas de muro y mapa
create index if not exists idx_pet_reports_public_location_gist
  on public.pet_reports using gist (public_location)
  where deleted_at is null;

create index if not exists idx_pet_reports_exact_location_gist
  on public.pet_reports using gist (exact_location)
  where deleted_at is null and status in ('active', 'monitoring');

create index if not exists idx_pet_reports_feed
  on public.pet_reports (report_type, status, species, event_at desc)
  where deleted_at is null and moderation_status = 'visible';

create index if not exists idx_pet_reports_owner
  on public.pet_reports (owner_id, created_at desc)
  where deleted_at is null;

-- =============================================================================
-- 5. Datos de contacto protegidos (`report_contacts`)
-- Aislados en una tabla separada sin SELECT público para prevenir scraping,
-- spam y extorsión. Solo el dueño o la RPC `get_report_contact` (autenticada
-- y con límite de frecuencia) podrán acceder a ellos.
-- =============================================================================
create table if not exists public.report_contacts (
  report_id uuid primary key references public.pet_reports(id) on delete cascade,
  contact_name text not null check (char_length(trim(contact_name)) >= 2),
  phone text,
  whatsapp text,
  email text,
  updated_at timestamptz not null default now(),
  constraint chk_at_least_one_contact check (
    coalesce(nullif(trim(phone), ''), nullif(trim(whatsapp), ''), nullif(trim(email), '')) is not null
  )
);

create trigger trg_report_contacts_updated_at
  before update on public.report_contacts
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 6. Fotografías de reportes (`report_photos`)
-- Guarda únicamente el path dentro de Supabase Storage (no Base64 ni binarios).
-- =============================================================================
create table if not exists public.report_photos (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.pet_reports(id) on delete cascade,
  storage_path text not null unique,
  is_primary boolean not null default false,
  sort_order smallint not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_report_photos_report
  on public.report_photos (report_id, sort_order asc);

-- Garantiza a nivel de BD que un reporte no tenga dos fotos principales a la vez
create unique index if not exists uq_report_photos_primary
  on public.report_photos (report_id)
  where is_primary = true;

-- =============================================================================
-- 7. Avistamientos asociados (`sightings`)
-- =============================================================================
create table if not exists public.sightings (
  id uuid primary key default gen_random_uuid(),
  pet_report_id uuid not null references public.pet_reports(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete restrict,
  location extensions.geography(Point, 4326) not null,
  approx_area text not null check (char_length(trim(approx_area)) >= 3),
  sighted_at timestamptz not null default now(),
  description text not null check (char_length(trim(description)) >= 5),
  observations text,
  photo_path text,
  moderation_status text not null default 'visible'
    check (moderation_status in ('visible', 'hidden')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create trigger trg_sightings_updated_at
  before update on public.sightings
  for each row execute function public.set_updated_at();

create index if not exists idx_sightings_location_gist
  on public.sightings using gist (location)
  where deleted_at is null;

create index if not exists idx_sightings_report
  on public.sightings (pet_report_id, sighted_at desc)
  where deleted_at is null and moderation_status = 'visible';

-- =============================================================================
-- 8. Zonas de interés / ubicaciones privadas del usuario (`user_locations`)
-- Cada zona guarda su propio radio (1, 3, 5 o 10 km) y especies de interés.
-- Nunca se exponen a otros usuarios.
-- =============================================================================
create table if not exists public.user_locations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null default 'manual_zone'
    check (source in ('manual_zone', 'last_foreground')),
  label text not null check (char_length(trim(label)) >= 1),
  location extensions.geography(Point, 4326) not null,
  radius_km smallint not null default 1 check (radius_km in (1, 3, 5, 10)),
  species_dog boolean not null default true,
  species_cat boolean not null default true,
  species_other boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_user_locations_updated_at
  before update on public.user_locations
  for each row execute function public.set_updated_at();

-- Índice espacial clave para ejecutar ST_DWithin de forma eficiente
create index if not exists idx_user_locations_location_gist
  on public.user_locations using gist (location)
  where is_active = true;

create index if not exists idx_user_locations_user
  on public.user_locations (user_id);

-- =============================================================================
-- 9. Preferencias globales de notificaciones (`notification_preferences`)
-- Interruptor maestro + valores por defecto al crear nuevas zonas.
-- =============================================================================
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  alerts_enabled boolean not null default true,
  default_radius_km smallint not null default 1 check (default_radius_km in (1, 3, 5, 10)),
  default_species_dog boolean not null default true,
  default_species_cat boolean not null default true,
  default_species_other boolean not null default true,
  sighting_alerts boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger trg_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 10. Dispositivos registrados (`device_tokens`)
-- =============================================================================
create table if not exists public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  expo_push_token text not null unique,
  platform text not null check (platform in ('ios', 'android')),
  device_name text,
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_device_tokens_updated_at
  before update on public.device_tokens
  for each row execute function public.set_updated_at();

create index if not exists idx_device_tokens_user_active
  on public.device_tokens (user_id)
  where is_active = true;

-- =============================================================================
-- 11. Historial y control de alertas enviadas (`notifications`)
-- Los índices únicos parciales evitan duplicados a nivel de motor SQL incluso
-- si una Edge Function reintenta el envío.
-- =============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_token_id uuid not null references public.device_tokens(id) on delete cascade,
  pet_report_id uuid not null references public.pet_reports(id) on delete cascade,
  sighting_id uuid references public.sightings(id) on delete cascade,
  notification_type text not null check (notification_type in ('lost_nearby', 'new_sighting')),
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed', 'invalid_token', 'delivered')),
  expo_ticket_id text,
  error_code text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create unique index if not exists uq_notif_lost_per_device
  on public.notifications (pet_report_id, device_token_id, notification_type)
  where sighting_id is null;

create unique index if not exists uq_notif_sighting_per_device
  on public.notifications (sighting_id, device_token_id)
  where sighting_id is not null;

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create index if not exists idx_notifications_pending_receipts
  on public.notifications (expo_ticket_id)
  where status = 'sent' and expo_ticket_id is not null;

-- =============================================================================
-- 12. Publicaciones guardadas (`saved_reports`)
-- =============================================================================
create table if not exists public.saved_reports (
  user_id uuid not null references public.profiles(id) on delete cascade,
  pet_report_id uuid not null references public.pet_reports(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, pet_report_id)
);

-- =============================================================================
-- 13. Denuncias y moderación (`content_reports`)
-- Renombrada desde `reports` para evitar confusión con `pet_reports`.
-- =============================================================================
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete restrict,
  target_type text not null check (target_type in ('pet_report', 'sighting')),
  target_id uuid not null,
  reason text not null
    check (reason in ('spam', 'scam', 'inappropriate', 'false_info', 'privacy', 'other')),
  details text,
  status text not null default 'open'
    check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_content_reports_status
  on public.content_reports (status, created_at desc);

-- =============================================================================
-- 14. Auditoría de acceso a contactos (`contact_access_logs`)
-- Permite aplicar límites de frecuencia (rate limit) al revelar teléfonos/emails.
-- =============================================================================
create table if not exists public.contact_access_logs (
  id bigint generated always as identity primary key,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  report_id uuid not null references public.pet_reports(id) on delete cascade,
  accessed_at timestamptz not null default now()
);

create index if not exists idx_contact_access_logs_viewer_time
  on public.contact_access_logs (viewer_id, accessed_at desc);
