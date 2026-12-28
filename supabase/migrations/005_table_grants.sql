-- =============================================================================
-- HUELLAS — Migración 005: Permisos SQL explícitos (GRANT de mínimo privilegio)
-- =============================================================================
-- Por qué hace falta esta migración:
--   PostgreSQL evalúa permisos en DOS capas:
--     1. GRANT de tabla/columna (¿tiene el rol permiso para intentar la acción?)
--     2. RLS (¿sobre qué filas concretas puede actuar?)
--   En proyectos Supabase con hardening de permisos por defecto, si falta el
--   GRANT explícito, Postgres devuelve `permission denied for table ...`
--   aunque las políticas RLS estén bien definidas.
-- =============================================================================

grant usage on schema public to anon, authenticated;

-- Limpieza explícita antes de otorgar mínimo privilegio
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.pet_reports from anon, authenticated;
revoke all on table public.report_contacts from anon, authenticated;
revoke all on table public.report_photos from anon, authenticated;
revoke all on table public.sightings from anon, authenticated;
revoke all on table public.user_locations from anon, authenticated;
revoke all on table public.notification_preferences from anon, authenticated;
revoke all on table public.device_tokens from anon, authenticated;
revoke all on table public.notifications from anon, authenticated;
revoke all on table public.saved_reports from anon, authenticated;
revoke all on table public.content_reports from anon, authenticated;
revoke all on table public.contact_access_logs from anon, authenticated;

-- profiles: solo lectura propia/mod y actualización de campos no sensibles (nunca `role`)
grant select on table public.profiles to authenticated;
grant update (full_name, avatar_url, default_phone, default_whatsapp)
  on table public.profiles to authenticated;

-- pet_reports: lectura y edición propias (controladas por RLS y trigger de campos inmutables).
-- INSERT y borrado lógico se hacen exclusivamente mediante RPCs `security definer`.
grant select, update on table public.pet_reports to authenticated;

-- report_contacts: lectura/edición solo dueño o moderador (otros usan `get_report_contact`)
grant select, update on table public.report_contacts to authenticated;

-- report_photos: lectura pública controlada por RLS; escritura/borrado por dueño
grant select on table public.report_photos to anon, authenticated;
grant insert, delete on table public.report_photos to authenticated;

-- sightings: lectura directa controlada por RLS (la comunidad usa `public_sightings`)
grant select on table public.sightings to authenticated;

-- Tablas estrictamente privadas por usuario (filtradas por RLS `user_id = auth.uid()`)
grant select, insert, update, delete on table public.user_locations to authenticated;
grant select, insert, update on table public.notification_preferences to authenticated;
grant select, insert, update, delete on table public.device_tokens to authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;
grant select, insert, delete on table public.saved_reports to authenticated;

-- content_reports: denunciar y ver propias; moderadores actualizan estado
grant select, insert, update on table public.content_reports to authenticated;

-- contact_access_logs: SIN permisos para anon/authenticated (solo RPC / service_role)

-- Vistas públicas seguras
grant select on public.public_pet_reports to anon, authenticated;
grant select on public.public_sightings to anon, authenticated;

-- También asegurar que los usuarios ya creados antes de este fix tengan fila en profiles
insert into public.profiles (id, full_name)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(u.email, ''), '@', 1), ''),
    'Usuario Huellas'
  )
from auth.users u
on conflict (id) do nothing;

insert into public.notification_preferences (user_id)
select u.id from auth.users u
on conflict (user_id) do nothing;
