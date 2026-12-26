-- INSERT … RETURNING braucht SELECT-Policy auf der neuen Zeile.
-- can_access_work_collection() sieht die In-Flight-Row nicht → RLS-Fehler
-- obwohl WITH CHECK erfüllt ist. Owner und collections.manage direkt erlauben.
-- File: 20260907130000_work_collections_select_insert_returning.sql
--
-- Idempotent.

begin;

drop policy if exists work_collections_select on public.work_collections;
create policy work_collections_select on public.work_collections
  for select to authenticated
  using (tenant_id = public.current_tenant_id()
         and (created_by = auth.uid()
              or public.has_permission('collections.manage')
              or public.can_access_work_collection(id, false)));

commit;
