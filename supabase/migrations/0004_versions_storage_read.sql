-- ArchiDoc — accès lecture et purge des versions documentaires dans le stockage privé
-- Les versions antérieures stockées dans document_versions suivent les mêmes
-- habilitations que le document courant et sont purgées avec lui depuis la corbeille.

drop policy if exists archives_read on storage.objects;
create policy archives_read on storage.objects for select to authenticated
  using (
    bucket_id = 'archives'
    and (
      exists (
        select 1 from public.documents d
        where d.deleted_at is null
          and public.can_access_scope(d.department, d.confidentiality)
          and (
            d.storage_path = storage.objects.name
            or exists (
              select 1 from public.document_versions v
              where v.document_id = d.id and v.storage_path = storage.objects.name
            )
          )
      )
      or (
        public.current_app_role() in ('admin', 'archiviste')
        and exists (
          select 1 from public.documents d
          where d.deleted_at is not null
            and public.can_access_scope(d.department, d.confidentiality)
            and (
              d.storage_path = storage.objects.name
              or exists (
                select 1 from public.document_versions v
                where v.document_id = d.id and v.storage_path = storage.objects.name
              )
            )
        )
      )
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and not exists (
          select 1 from public.documents d where d.storage_path = storage.objects.name
        )
        and not exists (
          select 1 from public.document_versions v where v.storage_path = storage.objects.name
        )
      )
    )
  );

drop policy if exists archives_delete on storage.objects;
create policy archives_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'archives'
    and (
      (
        public.current_app_role() in ('admin', 'archiviste')
        and exists (
          select 1 from public.documents d
          where d.deleted_at is not null
            and not d.legal_hold
            and public.can_access_scope(d.department, d.confidentiality)
            and (
              d.storage_path = storage.objects.name
              or exists (
                select 1 from public.document_versions v
                where v.document_id = d.id and v.storage_path = storage.objects.name
              )
            )
        )
      )
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and not exists (
          select 1 from public.documents d where d.storage_path = storage.objects.name
        )
        and not exists (
          select 1 from public.document_versions v where v.storage_path = storage.objects.name
        )
      )
    )
  );
