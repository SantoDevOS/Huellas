-- =============================================================================
-- HUELLAS — Migración 002: Seguridad RLS, vistas públicas y funciones RPC
-- =============================================================================
-- Principios de seguridad aplicados:
--   1. Deny-by-default: RLS habilitado en LAS 12 tablas.
--   2. RLS filtra filas, NO columnas: por eso `pet_reports` (que contiene
--      `exact_location`) NO tiene SELECT público directo. El muro y el mapa
--      leen exclusivamente desde la vista `public_pet_reports`, que omite
--      `exact_location` y excluye registros borrados (`deleted_at`) u ocultos.
--   3. `public_location` se genera UNA sola vez en el servidor usando PostGIS
--      (`ST_Project`, 110–190 m) dentro de `create_pet_report(...)`.
--   4. `report_contacts` no tiene SELECT público; otros usuarios autenticados
--      solo acceden mediante `get_report_contact(...)` con rate limit.
--   5. Todas las funciones `security definer` fijan `search_path = public, extensions`
--      para evitar ataques de hijacking de esquema.
-- =============================================================================

-- =============================================================================
-- 1. Funciones auxiliares de autorización e integridad
-- =============================================================================

create or replace function public.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('moderator', 'admin')
  );
$$;

revoke all on function public.is_moderator() from public;
grant execute on function public.is_moderator() to authenticated;

-- Permite que policies en `report_photos` verifiquen si un reporte es público
-- sin conceder SELECT directo sobre `pet_reports` (que contiene `exact_location`).
create or replace function public.is_public_pet_report(p_report_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pet_reports pr
    where pr.id = p_report_id
      and pr.deleted_at is null
      and pr.moderation_status = 'visible'
  );
$$;

revoke all on function public.is_public_pet_report(uuid) from public;
grant execute on function public.is_public_pet_report(uuid) to anon, authenticated;

-- Evita que un usuario común modifique su propio rol a 'admin' o 'moderator'.
create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
       and not public.is_moderator() then
      raise exception 'No tenés permisos para cambiar el rol de usuario.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_role on public.profiles;
create trigger trg_protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

-- Evita alterar campos sensibles en `pet_reports` mediante UPDATE directo.
create or replace function public.protect_pet_report_immutable_fields()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     and not public.is_moderator() then
    if new.owner_id is distinct from old.owner_id then
      raise exception 'No se puede reasignar el propietario del reporte.';
    end if;
    if new.public_location is distinct from old.public_location
       or new.exact_location is distinct from old.exact_location then
      raise exception 'La ubicación no puede modificarse directamente tras crear el reporte.';
    end if;
    if new.moderation_status is distinct from old.moderation_status then
      raise exception 'Solo moderación puede cambiar moderation_status.';
    end if;
    if new.is_demo is distinct from old.is_demo then
      raise exception 'No se puede cambiar is_demo.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_pet_report_fields on public.pet_reports;
create trigger trg_protect_pet_report_fields
  before update on public.pet_reports
  for each row execute function public.protect_pet_report_immutable_fields();

-- =============================================================================
-- 2. Trigger automático al registrarse en Supabase Auth
-- Crea `profiles` y `notification_preferences` por defecto en una transacción.
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Usuario Huellas'
  );

  if char_length(v_name) < 2 then
    v_name := 'Usuario Huellas';
  end if;

  insert into public.profiles (id, full_name)
  values (new.id, v_name)
  on conflict (id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 3. Habilitar Row Level Security (RLS) en LAS 12 tablas
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.pet_reports enable row level security;
alter table public.report_contacts enable row level security;
alter table public.report_photos enable row level security;
alter table public.sightings enable row level security;
alter table public.user_locations enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.device_tokens enable row level security;
alter table public.notifications enable row level security;
alter table public.saved_reports enable row level security;
alter table public.content_reports enable row level security;
alter table public.contact_access_logs enable row level security;

-- Revocar privilegios amplios por defecto en tablas sensibles
revoke all on table public.report_contacts from anon;
revoke all on table public.user_locations from anon;
revoke all on table public.notification_preferences from anon;
revoke all on table public.device_tokens from anon;
revoke all on table public.notifications from anon;
revoke all on table public.saved_reports from anon;
revoke all on table public.content_reports from anon;
revoke all on table public.contact_access_logs from anon, authenticated;

-- =============================================================================
-- 4. Políticas RLS por tabla
-- =============================================================================

-- 4.1 profiles: estrictamente privado (dueño o moderador)
drop policy if exists "profiles_select_own_or_mod" on public.profiles;
create policy "profiles_select_own_or_mod"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id or public.is_moderator());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 4.2 pet_reports: SELECT directo SOLO dueño o moderador (protege `exact_location`).
-- Los usuarios públicos consultan mediante la vista `public_pet_reports` o RPC.
-- INSERT directo bloqueado: se crea exclusivamente vía `create_pet_report(...)`.
drop policy if exists "pet_reports_select_owner_or_mod" on public.pet_reports;
create policy "pet_reports_select_owner_or_mod"
  on public.pet_reports for select
  to authenticated
  using (owner_id = auth.uid() or public.is_moderator());

drop policy if exists "pet_reports_update_owner_or_mod" on public.pet_reports;
create policy "pet_reports_update_owner_or_mod"
  on public.pet_reports for update
  to authenticated
  using ((owner_id = auth.uid() and deleted_at is null) or public.is_moderator())
  with check (owner_id = auth.uid() or public.is_moderator());

-- 4.3 report_contacts: SIN SELECT público. Solo dueño o moderador directamente.
drop policy if exists "report_contacts_select_owner_or_mod" on public.report_contacts;
create policy "report_contacts_select_owner_or_mod"
  on public.report_contacts for select
  to authenticated
  using (
    exists (
      select 1 from public.pet_reports pr
      where pr.id = report_id
        and (pr.owner_id = auth.uid() or public.is_moderator())
    )
  );

drop policy if exists "report_contacts_update_owner" on public.report_contacts;
create policy "report_contacts_update_owner"
  on public.report_contacts for update
  to authenticated
  using (
    exists (
      select 1 from public.pet_reports pr
      where pr.id = report_id
        and pr.owner_id = auth.uid()
        and pr.deleted_at is null
    )
  )
  with check (
    exists (
      select 1 from public.pet_reports pr
      where pr.id = report_id
        and pr.owner_id = auth.uid()
    )
  );

-- 4.4 report_photos: lectura pública solo para reportes visibles y no borrados.
drop policy if exists "report_photos_select_public" on public.report_photos;
create policy "report_photos_select_public"
  on public.report_photos for select
  to anon, authenticated
  using (
    public.is_public_pet_report(report_id)
    or exists (
      select 1 from public.pet_reports pr
      where pr.id = report_id
        and (pr.owner_id = auth.uid() or public.is_moderator())
    )
  );

drop policy if exists "report_photos_insert_owner" on public.report_photos;
create policy "report_photos_insert_owner"
  on public.report_photos for insert
  to authenticated
  with check (
    exists (
      select 1 from public.pet_reports pr
      where pr.id = report_id
        and pr.owner_id = auth.uid()
        and pr.deleted_at is null
    )
    and storage_path like auth.uid()::text || '/%'
  );

drop policy if exists "report_photos_delete_owner" on public.report_photos;
create policy "report_photos_delete_owner"
  on public.report_photos for delete
  to authenticated
  using (
    exists (
      select 1 from public.pet_reports pr
      where pr.id = report_id
        and (pr.owner_id = auth.uid() or public.is_moderator())
    )
  );

-- 4.5 sightings: lectura directa solo autor, dueño del reporte o moderador.
-- La comunidad lee desde la vista `public_sightings` (sin exponer `reporter_id`).
drop policy if exists "sightings_select_owner_or_mod" on public.sightings;
create policy "sightings_select_owner_or_mod"
  on public.sightings for select
  to authenticated
  using (
    reporter_id = auth.uid()
    or public.is_moderator()
    or exists (
      select 1 from public.pet_reports pr
      where pr.id = pet_report_id and pr.owner_id = auth.uid()
    )
  );

-- 4.6 user_locations: estrictamente privado
drop policy if exists "user_locations_all_own" on public.user_locations;
create policy "user_locations_all_own"
  on public.user_locations for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4.7 notification_preferences: estrictamente privado
drop policy if exists "notif_prefs_select_own" on public.notification_preferences;
create policy "notif_prefs_select_own"
  on public.notification_preferences for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "notif_prefs_insert_own" on public.notification_preferences;
create policy "notif_prefs_insert_own"
  on public.notification_preferences for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "notif_prefs_update_own" on public.notification_preferences;
create policy "notif_prefs_update_own"
  on public.notification_preferences for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4.8 device_tokens: estrictamente privado (el registro se hará vía RPC o upsert propio)
drop policy if exists "device_tokens_all_own" on public.device_tokens;
create policy "device_tokens_all_own"
  on public.device_tokens for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4.9 notifications: el usuario solo lee y marca `read_at` en sus propias alertas.
-- Se restringe UPDATE a nivel de columna para impedir alterar `status` o `expo_ticket_id`.
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

revoke update on table public.notifications from authenticated;
grant update (read_at) on table public.notifications to authenticated;

drop policy if exists "notifications_update_read_own" on public.notifications;
create policy "notifications_update_read_own"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4.10 saved_reports: estrictamente privado
drop policy if exists "saved_reports_all_own" on public.saved_reports;
create policy "saved_reports_all_own"
  on public.saved_reports for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- 4.11 content_reports: crear y ver las propias; moderadores ven y resuelven todas
drop policy if exists "content_reports_insert_own" on public.content_reports;
create policy "content_reports_insert_own"
  on public.content_reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

drop policy if exists "content_reports_select_own_or_mod" on public.content_reports;
create policy "content_reports_select_own_or_mod"
  on public.content_reports for select
  to authenticated
  using (reporter_id = auth.uid() or public.is_moderator());

drop policy if exists "content_reports_update_mod" on public.content_reports;
create policy "content_reports_update_mod"
  on public.content_reports for update
  to authenticated
  using (public.is_moderator())
  with check (public.is_moderator());

-- 4.12 contact_access_logs: RLS activo SIN políticas -> inaccesible desde el cliente.

-- =============================================================================
-- 5. Vistas públicas seguras (exponen SOLO columnas no sensibles)
-- =============================================================================

create or replace view public.public_pet_reports as
select
  pr.id,
  pr.owner_id,
  pr.report_type,
  pr.status,
  pr.moderation_status,
  pr.pet_name,
  pr.species,
  pr.breed,
  pr.age_approx,
  pr.size,
  pr.sex,
  pr.color,
  pr.distinctive_marks,
  pr.has_collar,
  pr.collar_description,
  pr.has_id_tag,
  pr.responds_to,
  pr.description,
  pr.circumstances,
  pr.additional_info,
  -- SOLO la ubicación pública aproximada (NUNCA exact_location)
  extensions.ST_Y(pr.public_location::extensions.geometry) as public_lat,
  extensions.ST_X(pr.public_location::extensions.geometry) as public_lng,
  pr.approx_area,
  pr.event_at,
  pr.is_demo,
  pr.created_at,
  pr.updated_at,
  coalesce(
    (
      select count(*)::int
      from public.sightings s
      where s.pet_report_id = pr.id
        and s.deleted_at is null
        and s.moderation_status = 'visible'
    ),
    0
  ) as sightings_count
from public.pet_reports pr
where pr.deleted_at is null
  and pr.moderation_status = 'visible';

grant select on public.public_pet_reports to anon, authenticated;

create or replace view public.public_sightings as
select
  s.id,
  s.pet_report_id,
  -- Solo primer nombre / inicial para evitar exponer datos personales completos
  split_part(p.full_name, ' ', 1) as reporter_first_name,
  extensions.ST_Y(s.location::extensions.geometry) as lat,
  extensions.ST_X(s.location::extensions.geometry) as lng,
  s.approx_area,
  s.sighted_at,
  s.description,
  s.observations,
  s.photo_path,
  s.moderation_status,
  s.is_demo,
  s.created_at
from public.sightings s
join public.profiles p on p.id = s.reporter_id
join public.pet_reports pr on pr.id = s.pet_report_id
where s.deleted_at is null
  and s.moderation_status = 'visible'
  and pr.deleted_at is null
  and pr.moderation_status = 'visible';

grant select on public.public_sightings to anon, authenticated;

-- =============================================================================
-- 6. Funciones RPC seguras (operaciones atómicas del servidor)
-- =============================================================================

-- 6.1 Crear reporte (atómico + rate limit + public_location fija server-side)
create or replace function public.create_pet_report(
  p_report_type text,
  p_species text,
  p_size text,
  p_sex text,
  p_color text,
  p_description text,
  p_approx_area text,
  p_exact_lat double precision,
  p_exact_lng double precision,
  p_event_at timestamptz,
  p_contact_name text,
  p_contact_phone text default null,
  p_contact_whatsapp text default null,
  p_contact_email text default null,
  p_pet_name text default null,
  p_breed text default null,
  p_age_approx text default null,
  p_distinctive_marks text default null,
  p_has_collar boolean default false,
  p_collar_description text default null,
  p_has_id_tag boolean default false,
  p_responds_to text default null,
  p_circumstances text default null,
  p_additional_info text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_recent_count int;
  v_exact_geog extensions.geography(Point, 4326);
  v_public_geog extensions.geography(Point, 4326);
  v_offset_meters double precision;
  v_azimuth_rad double precision;
  v_report_id uuid;
begin
  if v_user_id is null then
    raise exception 'Debés iniciar sesión para publicar un reporte.';
  end if;

  -- Validar coordenadas reales
  if p_exact_lat < -90 or p_exact_lat > 90 or p_exact_lng < -180 or p_exact_lng > 180 then
    raise exception 'Coordenadas geográficas inválidas.';
  end if;

  -- Rate limit: máximo 5 reportes por usuario cada 24 horas
  select count(*) into v_recent_count
  from public.pet_reports
  where owner_id = v_user_id
    and created_at >= now() - interval '24 hours';

  if v_recent_count >= 5 then
    raise exception 'Alcanzaste el límite de 5 reportes cada 24 horas.';
  end if;

  -- Validar al menos un medio de contacto
  if coalesce(
       nullif(trim(p_contact_phone), ''),
       nullif(trim(p_contact_whatsapp), ''),
       nullif(trim(p_contact_email), '')
     ) is null then
    raise exception 'Debés ingresar al menos un medio de contacto.';
  end if;

  -- Construir punto exacto (privado) y generar desplazamiento fijo de 110–190 m UNA sola vez
  v_exact_geog := extensions.ST_SetSRID(
    extensions.ST_MakePoint(p_exact_lng, p_exact_lat), 4326
  )::extensions.geography;

  v_offset_meters := 110 + random() * 80;
  v_azimuth_rad := random() * 2 * pi();
  v_public_geog := extensions.ST_Project(v_exact_geog, v_offset_meters, v_azimuth_rad);

  insert into public.pet_reports (
    owner_id,
    report_type,
    species,
    size,
    sex,
    color,
    description,
    approx_area,
    exact_location,
    public_location,
    event_at,
    pet_name,
    breed,
    age_approx,
    distinctive_marks,
    has_collar,
    collar_description,
    has_id_tag,
    responds_to,
    circumstances,
    additional_info
  )
  values (
    v_user_id,
    p_report_type,
    p_species,
    p_size,
    p_sex,
    trim(p_color),
    trim(p_description),
    trim(p_approx_area),
    v_exact_geog,
    v_public_geog,
    coalesce(p_event_at, now()),
    nullif(trim(p_pet_name), ''),
    nullif(trim(p_breed), ''),
    nullif(trim(p_age_approx), ''),
    nullif(trim(p_distinctive_marks), ''),
    coalesce(p_has_collar, false),
    nullif(trim(p_collar_description), ''),
    coalesce(p_has_id_tag, false),
    nullif(trim(p_responds_to), ''),
    nullif(trim(p_circumstances), ''),
    nullif(trim(p_additional_info), '')
  )
  returning id into v_report_id;

  insert into public.report_contacts (
    report_id, contact_name, phone, whatsapp, email
  )
  values (
    v_report_id,
    trim(p_contact_name),
    nullif(trim(p_contact_phone), ''),
    nullif(trim(p_contact_whatsapp), ''),
    nullif(trim(p_contact_email), '')
  );

  return v_report_id;
end;
$$;

revoke all on function public.create_pet_report(
  text, text, text, text, text, text, text,
  double precision, double precision, timestamptz,
  text, text, text, text, text, text, text, text,
  boolean, text, boolean, text, text, text
) from public;
grant execute on function public.create_pet_report(
  text, text, text, text, text, text, text,
  double precision, double precision, timestamptz,
  text, text, text, text, text, text, text, text,
  boolean, text, boolean, text, text, text
) to authenticated;

-- 6.2 Revelar contacto protegido (exige sesión + auditoría + rate limit)
create or replace function public.get_report_contact(p_report_id uuid)
returns table (
  report_id uuid,
  contact_name text,
  phone text,
  whatsapp text,
  email text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_owner_id uuid;
  v_distinct_recent int;
begin
  if v_user_id is null then
    raise exception 'Debés iniciar sesión para ver los datos de contacto.';
  end if;

  select pr.owner_id into v_owner_id
  from public.pet_reports pr
  where pr.id = p_report_id
    and pr.deleted_at is null
    and (pr.moderation_status = 'visible' or pr.owner_id = v_user_id or public.is_moderator());

  if v_owner_id is null then
    raise exception 'Reporte no disponible.';
  end if;

  -- El dueño y moderadores no consumen rate limit
  if v_owner_id <> v_user_id and not public.is_moderator() then
    select count(distinct cal.report_id) into v_distinct_recent
    from public.contact_access_logs cal
    where cal.viewer_id = v_user_id
      and cal.accessed_at >= now() - interval '1 hour';

    if v_distinct_recent >= 15 and not exists (
      select 1 from public.contact_access_logs cal
      where cal.viewer_id = v_user_id
        and cal.report_id = p_report_id
        and cal.accessed_at >= now() - interval '1 hour'
    ) then
      raise exception 'Por seguridad alcanzaste el límite de consultas de contacto por hora.';
    end if;

    insert into public.contact_access_logs (viewer_id, report_id)
    values (v_user_id, p_report_id);
  end if;

  return query
  select rc.report_id, rc.contact_name, rc.phone, rc.whatsapp, rc.email
  from public.report_contacts rc
  where rc.report_id = p_report_id;
end;
$$;

revoke all on function public.get_report_contact(uuid) from public;
grant execute on function public.get_report_contact(uuid) to authenticated;

-- 6.3 Crear avistamiento (rate limit + validación de reporte padre)
create or replace function public.create_sighting(
  p_pet_report_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_approx_area text,
  p_description text,
  p_sighted_at timestamptz default now(),
  p_observations text default null,
  p_photo_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_recent_count int;
  v_sighting_id uuid;
begin
  if v_user_id is null then
    raise exception 'Debés iniciar sesión para informar un avistamiento.';
  end if;

  if p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
    raise exception 'Coordenadas inválidas.';
  end if;

  if not exists (
    select 1 from public.pet_reports pr
    where pr.id = p_pet_report_id
      and pr.report_type = 'lost'
      and pr.status in ('active', 'monitoring')
      and pr.deleted_at is null
      and pr.moderation_status = 'visible'
  ) then
    raise exception 'Este reporte no acepta avistamientos.';
  end if;

  if p_photo_path is not null and p_photo_path not like v_user_id::text || '/%' then
    raise exception 'Ruta de fotografía inválida.';
  end if;

  -- Rate limit: máx. 10 avistamientos/hora por usuario
  select count(*) into v_recent_count
  from public.sightings
  where reporter_id = v_user_id
    and created_at >= now() - interval '1 hour';

  if v_recent_count >= 10 then
    raise exception 'Alcanzaste el límite de avistamientos por hora.';
  end if;

  insert into public.sightings (
    pet_report_id, reporter_id, location, approx_area,
    sighted_at, description, observations, photo_path
  )
  values (
    p_pet_report_id,
    v_user_id,
    extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng, p_lat), 4326)::extensions.geography,
    trim(p_approx_area),
    coalesce(p_sighted_at, now()),
    trim(p_description),
    nullif(trim(p_observations), ''),
    nullif(trim(p_photo_path), '')
  )
  returning id into v_sighting_id;

  return v_sighting_id;
end;
$$;

revoke all on function public.create_sighting(
  uuid, double precision, double precision, text, text, timestamptz, text, text
) from public;
grant execute on function public.create_sighting(
  uuid, double precision, double precision, text, text, timestamptz, text, text
) to authenticated;

-- 6.4 Borrado lógico seguro de un reporte (`deleted_at`)
create or replace function public.soft_delete_pet_report(p_report_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sesión requerida.';
  end if;

  update public.pet_reports
  set deleted_at = now()
  where id = p_report_id
    and deleted_at is null
    and (owner_id = v_user_id or public.is_moderator());

  if not found then
    raise exception 'No tenés permisos o el reporte no existe.';
  end if;
end;
$$;

revoke all on function public.soft_delete_pet_report(uuid) from public;
grant execute on function public.soft_delete_pet_report(uuid) to authenticated;
