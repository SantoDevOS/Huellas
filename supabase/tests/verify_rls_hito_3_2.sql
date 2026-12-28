-- =============================================================================
-- HUELLAS — Verificación rápida de RLS y vistas (Hito 3.2)
-- Ejecutá esto en Supabase SQL Editor después de correr 002_rls_and_rpcs.sql.
-- =============================================================================

-- 1. Confirmar que LAS 12 tablas tienen RLS habilitado (`rowsecurity = true`)
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

-- 2. Confirmar que las vistas públicas existen y NO incluyen `exact_location` ni `reporter_id`
select table_name, column_name
from information_schema.columns
where table_schema = 'public'
  and table_name in ('public_pet_reports', 'public_sightings')
order by table_name, ordinal_position;

-- 3. Confirmar que las RPC clave existen
select routine_name, security_type
from information_schema.routines
where routine_schema = 'public'
  and routine_name in (
    'is_moderator',
    'create_pet_report',
    'get_report_contact',
    'create_sighting',
    'soft_delete_pet_report'
  )
order by routine_name;
