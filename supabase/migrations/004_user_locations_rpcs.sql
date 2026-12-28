-- =============================================================================
-- HUELLAS — Migración 004: RPCs limpias para `user_locations`
-- =============================================================================
-- Por qué existen estas funciones:
--   PostgREST devuelve columnas PostGIS (`geography`) en formato hexadecimal
--   EWKB. Estas RPCs devuelven y reciben `lat`/`lng` numéricos directamente,
--   validan rangos y garantizan `user_id = auth.uid()`.
-- =============================================================================

create or replace function public.get_my_user_locations()
returns table (
  id uuid,
  user_id uuid,
  source text,
  label text,
  lat double precision,
  lng double precision,
  radius_km smallint,
  species_dog boolean,
  species_cat boolean,
  species_other boolean,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public, extensions
as $$
  select
    ul.id,
    ul.user_id,
    ul.source,
    ul.label,
    extensions.ST_Y(ul.location::extensions.geometry) as lat,
    extensions.ST_X(ul.location::extensions.geometry) as lng,
    ul.radius_km,
    ul.species_dog,
    ul.species_cat,
    ul.species_other,
    ul.is_active,
    ul.created_at,
    ul.updated_at
  from public.user_locations ul
  where ul.user_id = auth.uid()
  order by ul.created_at asc;
$$;

revoke all on function public.get_my_user_locations() from public;
grant execute on function public.get_my_user_locations() to authenticated;

create or replace function public.upsert_user_location(
  p_source text,
  p_label text,
  p_lat double precision,
  p_lng double precision,
  p_radius_km smallint,
  p_species_dog boolean,
  p_species_cat boolean,
  p_species_other boolean,
  p_is_active boolean,
  p_id uuid default null
)
returns table (
  id uuid,
  user_id uuid,
  source text,
  label text,
  lat double precision,
  lng double precision,
  radius_km smallint,
  species_dog boolean,
  species_cat boolean,
  species_other boolean,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_geog extensions.geography(Point, 4326);
  v_id uuid;
begin
  if v_user_id is null then
    raise exception 'Debés iniciar sesión para guardar zonas de interés.';
  end if;

  if p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
    raise exception 'Coordenadas inválidas.';
  end if;

  if p_radius_km not in (1, 3, 5, 10) then
    raise exception 'Radio permitido: 1, 3, 5 o 10 km.';
  end if;

  v_geog := extensions.ST_SetSRID(
    extensions.ST_MakePoint(p_lng, p_lat), 4326
  )::extensions.geography;

  if p_id is not null then
    update public.user_locations ul
    set
      source = p_source,
      label = trim(p_label),
      location = v_geog,
      radius_km = p_radius_km,
      species_dog = p_species_dog,
      species_cat = p_species_cat,
      species_other = p_species_other,
      is_active = p_is_active
    where ul.id = p_id
      and ul.user_id = v_user_id
    returning ul.id into v_id;

    if v_id is null then
      raise exception 'Zona no encontrada o sin permisos.';
    end if;
  else
    insert into public.user_locations (
      user_id, source, label, location, radius_km,
      species_dog, species_cat, species_other, is_active
    )
    values (
      v_user_id, p_source, trim(p_label), v_geog, p_radius_km,
      p_species_dog, p_species_cat, p_species_other, p_is_active
    )
    returning user_locations.id into v_id;
  end if;

  return query
  select
    ul.id,
    ul.user_id,
    ul.source,
    ul.label,
    extensions.ST_Y(ul.location::extensions.geometry) as lat,
    extensions.ST_X(ul.location::extensions.geometry) as lng,
    ul.radius_km,
    ul.species_dog,
    ul.species_cat,
    ul.species_other,
    ul.is_active,
    ul.created_at,
    ul.updated_at
  from public.user_locations ul
  where ul.id = v_id;
end;
$$;

revoke all on function public.upsert_user_location(
  text, text, double precision, double precision, smallint,
  boolean, boolean, boolean, boolean, uuid
) from public;
grant execute on function public.upsert_user_location(
  text, text, double precision, double precision, smallint,
  boolean, boolean, boolean, boolean, uuid
) to authenticated;
