-- =============================================================================
-- HUELLAS — Migración 007: Destinatarios de alertas (PostGIS) y gestión de tokens
-- =============================================================================
-- Principios de seguridad:
--   1. `find_lost_pet_alert_recipients` y `find_sighting_alert_recipients` son
--      EXCLUSIVAS de `service_role` (Edge Functions). Ningún usuario puede
--      llamarlas para descubrir tokens ni dónde viven otros vecinos.
--   2. No devuelven coordenadas privadas de ningún usuario.
--   3. Deduplican por `device_token_id` aunque el usuario tenga varias zonas
--      superpuestas ("Casa" y "Trabajo") y excluyen registros ya existentes en
--      `notifications`.
--   4. `register_device_token` reasigna de forma segura un token cuando cambia
--      la cuenta que inició sesión en el mismo teléfono.
-- =============================================================================

-- 1. Destinatarios para alerta de mascota perdida cercana (SOLO service_role)
create or replace function public.find_lost_pet_alert_recipients(p_report_id uuid)
returns table (
  user_id uuid,
  device_token_id uuid,
  expo_push_token text,
  pet_name text,
  species text,
  color text,
  approx_area text,
  matched_zone_label text,
  approx_distance_meters integer
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
begin
  return query
  select distinct on (dt.id)
    ul.user_id,
    dt.id as device_token_id,
    dt.expo_push_token,
    pr.pet_name,
    pr.species,
    pr.color,
    pr.approx_area,
    ul.label as matched_zone_label,
    (round(extensions.ST_Distance(ul.location, pr.exact_location) / 50.0) * 50)::integer as approx_distance_meters
  from public.pet_reports pr
  join public.user_locations ul
    on ul.is_active = true
   and ul.user_id <> pr.owner_id
   and extensions.ST_DWithin(ul.location, pr.exact_location, ul.radius_km * 1000.0)
  join public.notification_preferences np
    on np.user_id = ul.user_id
   and np.alerts_enabled = true
  join public.device_tokens dt
    on dt.user_id = ul.user_id
   and dt.is_active = true
  where pr.id = p_report_id
    and pr.report_type = 'lost'
    and pr.status in ('active', 'monitoring')
    and pr.deleted_at is null
    and pr.moderation_status = 'visible'
    -- Filtro por especie configurado en CADA zona de interés
    and (
      (pr.species = 'dog' and ul.species_dog = true)
      or (pr.species = 'cat' and ul.species_cat = true)
      or (pr.species = 'other' and ul.species_other = true)
    )
    -- Evita reenviar si ya existe una notificación para este reporte + dispositivo
    and not exists (
      select 1
      from public.notifications n
      where n.pet_report_id = pr.id
        and n.device_token_id = dt.id
        and n.notification_type = 'lost_nearby'
        and n.sighting_id is null
    )
  order by dt.id, extensions.ST_Distance(ul.location, pr.exact_location) asc;
end;
$$;

revoke all on function public.find_lost_pet_alert_recipients(uuid) from public, anon, authenticated;
grant execute on function public.find_lost_pet_alert_recipients(uuid) to service_role;

-- 2. Destinatario (dueño del reporte) para alerta de nuevo avistamiento (SOLO service_role)
create or replace function public.find_sighting_alert_recipients(p_sighting_id uuid)
returns table (
  user_id uuid,
  device_token_id uuid,
  expo_push_token text,
  pet_report_id uuid,
  pet_name text,
  approx_area text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return query
  select
    pr.owner_id as user_id,
    dt.id as device_token_id,
    dt.expo_push_token,
    pr.id as pet_report_id,
    pr.pet_name,
    s.approx_area
  from public.sightings s
  join public.pet_reports pr on pr.id = s.pet_report_id
  join public.notification_preferences np
    on np.user_id = pr.owner_id
   and np.alerts_enabled = true
   and np.sighting_alerts = true
  join public.device_tokens dt
    on dt.user_id = pr.owner_id
   and dt.is_active = true
  where s.id = p_sighting_id
    and s.deleted_at is null
    and s.moderation_status = 'visible'
    and pr.report_type = 'lost'
    and pr.status in ('active', 'monitoring')
    and pr.deleted_at is null
    and pr.moderation_status = 'visible'
    and pr.owner_id <> s.reporter_id
    and not exists (
      select 1
      from public.notifications n
      where n.sighting_id = s.id
        and n.device_token_id = dt.id
    );
end;
$$;

revoke all on function public.find_sighting_alert_recipients(uuid) from public, anon, authenticated;
grant execute on function public.find_sighting_alert_recipients(uuid) to service_role;

-- 3. Registrar o reasignar token Expo Push del dispositivo actual
create or replace function public.register_device_token(
  p_token text,
  p_platform text,
  p_device_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_token text := trim(coalesce(p_token, ''));
  v_id uuid;
begin
  if v_user_id is null then
    raise exception 'Debés iniciar sesión para registrar notificaciones.';
  end if;

  if p_platform not in ('ios', 'android') then
    raise exception 'Plataforma inválida.';
  end if;

  if v_token not like 'ExponentPushToken[%]' and v_token not like 'ExpoPushToken[%]' then
    raise exception 'Formato de token Expo Push inválido.';
  end if;

  insert into public.device_tokens (
    user_id, expo_push_token, platform, device_name, is_active, last_seen_at
  )
  values (
    v_user_id, v_token, p_platform, nullif(trim(p_device_name), ''), true, now()
  )
  on conflict (expo_push_token) do update set
    user_id = v_user_id,
    platform = excluded.platform,
    device_name = coalesce(excluded.device_name, device_tokens.device_name),
    is_active = true,
    last_seen_at = now()
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.register_device_token(text, text, text) from public;
grant execute on function public.register_device_token(text, text, text) to authenticated;

-- 4. Desactivar token al cerrar sesión en un dispositivo
create or replace function public.deactivate_device_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return;
  end if;

  update public.device_tokens
  set is_active = false, last_seen_at = now()
  where expo_push_token = trim(coalesce(p_token, ''))
    and user_id = v_user_id;
end;
$$;

revoke all on function public.deactivate_device_token(text) from public;
grant execute on function public.deactivate_device_token(text) to authenticated;
