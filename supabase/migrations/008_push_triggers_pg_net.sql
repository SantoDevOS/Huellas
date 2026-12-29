-- =============================================================================
-- HUELLAS — Migración 008: Triggers automáticos de alertas con pg_net + Vault
-- =============================================================================
-- Ventajas frente a webhooks manuales en la UI:
--   1. Todo queda versionado y reproducible en Git.
--   2. El secreto `huellas_webhook_secret` vive cifrado en Supabase Vault
--      (nunca se escribe dentro de archivos SQL ni en GitHub).
--   3. Si el secreto aún no está cargado, emite un NOTICE y NO bloquea la
--      publicación del reporte de una mascota perdida.
-- =============================================================================

create extension if not exists pg_net with schema extensions;

create or replace function public.notify_lost_pet_edge_function()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text;
begin
  if new.report_type <> 'lost'
     or new.status not in ('active', 'monitoring')
     or new.deleted_at is not null then
    return new;
  end if;

  select ds.decrypted_secret into v_secret
  from vault.decrypted_secrets ds
  where ds.name = 'huellas_webhook_secret'
  limit 1;

  if v_secret is null then
    raise notice 'huellas_webhook_secret no encontrado en Vault; alerta push omitida.';
    return new;
  end if;

  perform net.http_post(
    url := 'https://pezulgccjeginpuirafe.supabase.co/functions/v1/dispatch-pet-alert',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', v_secret
    ),
    body := jsonb_build_object(
      'report_id', new.id,
      'record', jsonb_build_object(
        'id', new.id,
        'report_type', new.report_type,
        'status', new.status
      )
    )
  );

  return new;
end;
$$;

drop trigger if exists trg_dispatch_lost_pet_alert on public.pet_reports;
create trigger trg_dispatch_lost_pet_alert
  after insert on public.pet_reports
  for each row execute function public.notify_lost_pet_edge_function();

create or replace function public.notify_sighting_edge_function()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_secret text;
begin
  if new.deleted_at is not null then
    return new;
  end if;

  select ds.decrypted_secret into v_secret
  from vault.decrypted_secrets ds
  where ds.name = 'huellas_webhook_secret'
  limit 1;

  if v_secret is null then
    raise notice 'huellas_webhook_secret no encontrado en Vault; alerta de avistamiento omitida.';
    return new;
  end if;

  perform net.http_post(
    url := 'https://pezulgccjeginpuirafe.supabase.co/functions/v1/dispatch-sighting-alert',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-webhook-secret', v_secret
    ),
    body := jsonb_build_object(
      'sighting_id', new.id,
      'record', jsonb_build_object(
        'id', new.id
      )
    )
  );

  return new;
end;
$$;

drop trigger if exists trg_dispatch_sighting_alert on public.sightings;
create trigger trg_dispatch_sighting_alert
  after insert on public.sightings
  for each row execute function public.notify_sighting_edge_function();
