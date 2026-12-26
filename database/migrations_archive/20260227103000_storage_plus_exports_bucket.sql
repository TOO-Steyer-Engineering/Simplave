-- Storage: ensure plus_exports bucket exists (for export v2 runner uploads)
-- File: 20260227103000_storage_plus_exports_bucket.sql

begin;

insert into storage.buckets (id, name, public)
values ('plus_exports', 'plus_exports', false)
on conflict (id) do nothing;

-- storage.objects has RLS enabled by default in Supabase; migration user cannot alter it

drop policy if exists plus_exports_objects_select on storage.objects;
create policy plus_exports_objects_select
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'plus_exports');

drop policy if exists plus_exports_objects_insert on storage.objects;
create policy plus_exports_objects_insert
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'plus_exports');

drop policy if exists plus_exports_objects_update on storage.objects;
create policy plus_exports_objects_update
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'plus_exports')
  with check (bucket_id = 'plus_exports');

drop policy if exists plus_exports_objects_delete on storage.objects;
create policy plus_exports_objects_delete
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'plus_exports');

commit;
