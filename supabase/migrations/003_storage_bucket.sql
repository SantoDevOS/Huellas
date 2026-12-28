-- =============================================================================
-- HUELLAS — Migración 003: Supabase Storage seguro (`pet-photos`)
-- =============================================================================
-- Decisiones de seguridad:
--   - Bucket `pet-photos` con límite estricto de 5 MB por archivo y únicamente
--     tipos MIME de imagen reales (`image/jpeg`, `image/png`, `image/webp`).
--   - `public = true` permite mostrar fotos de reportes públicos rápido y con
--     caché CDN (las rutas contienen UUIDs no predecibles). Al purgar o moderar
--     un reporte en el futuro, también se elimina el objeto en Storage.
--   - Escritura, actualización y borrado restringidos por RLS a la carpeta del
--     propio usuario: `<user_id>/<report_id>/<uuid>.jpg`.
--   - Moderadores/admins pueden eliminar imágenes inapropiadas.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'pet-photos',
  'pet-photos',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Subida: solo usuarios autenticados dentro de su propia carpeta `<uid>/...`
drop policy if exists "pet_photos_insert_own_folder" on storage.objects;
create policy "pet_photos_insert_own_folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Actualización: solo el dueño de la carpeta
drop policy if exists "pet_photos_update_own_folder" on storage.objects;
create policy "pet_photos_update_own_folder"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'pet-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Eliminación: dueño de la carpeta o moderador/admin
drop policy if exists "pet_photos_delete_own_or_mod" on storage.objects;
create policy "pet_photos_delete_own_or_mod"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'pet-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_moderator()
    )
  );
