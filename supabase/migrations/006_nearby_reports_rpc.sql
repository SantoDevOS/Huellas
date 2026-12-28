-- =============================================================================
-- HUELLAS — Migración 006: Consultas geoespaciales reales con PostGIS
-- =============================================================================
-- Decisiones de seguridad y rendimiento:
--   1. Filtra y calcula distancias sobre `public_location` (NUNCA `exact_location`)
--      y redondea `distance_meters` al múltiplo de 50 m más cercano para impedir
--      que se infiera el domicilio exacto mediante consultas desde distintos puntos.
--   2. `extensions.ST_DWithin` aprovecha el índice GiST
--      `idx_pet_reports_public_location_gist` para escalar a miles de reportes.
--   3. Excluye siempre reportes borrados (`deleted_at`), ocultos o cerrados.
-- =============================================================================

create or replace function public.list_nearby_pet_reports(
  p_lat double precision,
  p_lng double precision,
  p_radius_km integer default 5,
  p_report_type text default null,
  p_species text default null
)
returns table (
  id uuid,
  owner_id uuid,
  report_type text,
  status text,
  moderation_status text,
  pet_name text,
  species text,
  breed text,
  age_approx text,
  size text,
  sex text,
  color text,
  distinctive_marks text,
  has_collar boolean,
  collar_description text,
  has_id_tag boolean,
  responds_to text,
  description text,
  circumstances text,
  additional_info text,
  public_lat double precision,
  public_lng double precision,
  approx_area text,
  event_at timestamptz,
  is_demo boolean,
  created_at timestamptz,
  updated_at timestamptz,
  sightings_count integer,
  distance_meters integer
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_origin extensions.geography(Point, 4326);
  v_radius_meters double precision;
begin
  if p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
    raise exception 'Coordenadas inválidas.';
  end if;

  -- Límite de seguridad para evitar barridos globales innecesarios
  v_radius_meters := greatest(1, least(coalesce(p_radius_km, 5), 50)) * 1000.0;

  v_origin := extensions.ST_SetSRID(
    extensions.ST_MakePoint(p_lng, p_lat), 4326
  )::extensions.geography;

  return query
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
    ) as sightings_count,
    (round(extensions.ST_Distance(pr.public_location, v_origin) / 50.0) * 50)::integer as distance_meters
  from public.pet_reports pr
  where pr.deleted_at is null
    and pr.moderation_status = 'visible'
    and pr.status <> 'closed'
    and extensions.ST_DWithin(pr.public_location, v_origin, v_radius_meters)
    and (
      p_report_type is null
      or (p_report_type = 'lost' and pr.report_type = 'lost' and pr.status <> 'reunited')
      or (p_report_type = 'found' and (pr.report_type = 'found' or pr.status = 'reunited'))
    )
    and (p_species is null or pr.species = p_species)
  order by distance_meters asc, pr.created_at desc;
end;
$$;

revoke all on function public.list_nearby_pet_reports(
  double precision, double precision, integer, text, text
) from public;
grant execute on function public.list_nearby_pet_reports(
  double precision, double precision, integer, text, text
) to anon, authenticated;

-- Avistamientos cercanos dentro del radio solicitado
create or replace function public.list_nearby_sightings(
  p_lat double precision,
  p_lng double precision,
  p_radius_km integer default 5
)
returns table (
  id uuid,
  pet_report_id uuid,
  reporter_first_name text,
  lat double precision,
  lng double precision,
  approx_area text,
  sighted_at timestamptz,
  description text,
  observations text,
  photo_path text,
  moderation_status text,
  is_demo boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_origin extensions.geography(Point, 4326);
  v_radius_meters double precision;
begin
  if p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
    raise exception 'Coordenadas inválidas.';
  end if;

  v_radius_meters := greatest(1, least(coalesce(p_radius_km, 5), 50)) * 1000.0;

  v_origin := extensions.ST_SetSRID(
    extensions.ST_MakePoint(p_lng, p_lat), 4326
  )::extensions.geography;

  return query
  select
    s.id,
    s.pet_report_id,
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
    and pr.moderation_status = 'visible'
    and pr.status <> 'closed'
    and extensions.ST_DWithin(s.location, v_origin, v_radius_meters)
  order by s.sighted_at desc;
end;
$$;

revoke all on function public.list_nearby_sightings(
  double precision, double precision, integer
) from public;
grant execute on function public.list_nearby_sightings(
  double precision, double precision, integer
) to anon, authenticated;
