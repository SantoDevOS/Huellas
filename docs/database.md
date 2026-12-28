# Base de datos y Seguridad — Huellas (PostgreSQL + PostGIS)

Este documento resume el esquema versionado en `supabase/migrations/`.

## Migraciones aplicadas
| Archivo | Descripción |
| :--- | :--- |
| `001_initial_schema.sql` | Habilita PostGIS (`extensions`), crea las 12 tablas normalizadas, restricciones `CHECK`, índices `GiST` y `B-Tree`, unicidad anti-duplicados y triggers `set_updated_at()`. |
| `002_rls_and_rpcs.sql` | Activa RLS en las 12 tablas, crea vistas seguras (`public_pet_reports`, `public_sightings`), trigger `handle_new_user()`, protecciones de columnas inmutables/roles y RPCs atómicas (`create_pet_report`, `get_report_contact`, `create_sighting`, `soft_delete_pet_report`, `is_moderator`, `is_public_pet_report`). |
| `003_storage_bucket.sql` | Crea bucket `pet-photos` (máx. 5 MB, solo `jpeg/png/webp`) con policies RLS por carpeta (`<user_id>/...`). |
| `004_user_locations_rpcs.sql` | RPCs `get_my_user_locations()` y `upsert_user_location(...)` para exponer/recibir `lat`/`lng` numéricos desde PostGIS `geography`. |

## Garantías de privacidad y seguridad
- **`exact_location` privada:** `pet_reports` no permite `SELECT` público directo; la comunidad consulta `public_pet_reports`, que solo expone `public_lat`/`public_lng`.
- **Ubicación pública fija:** `create_pet_report` desplaza `exact_location` entre `110 m` y `190 m` con `ST_Project` **una sola vez al crear el reporte**, previniendo ataques de triangulación.
- **Contactos aislados:** `report_contacts` no tiene `SELECT` público; `get_report_contact` exige sesión, audita en `contact_access_logs` y limita a 15 reportes distintos por hora.
- **Borrado lógico:** `soft_delete_pet_report` establece `deleted_at` y excluye el reporte de todas las vistas públicas y futuras alertas.
- **Anti-duplicados push:** índices únicos parciales en `notifications` (`uq_notif_lost_per_device`, `uq_notif_sighting_per_device`).
- **Tokens cifrados en cliente:** la app almacena la sesión de Supabase con `expo-secure-store` fragmentado en bloques de 1800 bytes.
