-- ArchiDoc — cohérence des accès, de la corbeille et des écritures liées
-- Les comptes désactivés perdent leur périmètre, les suppressions définitives
-- exigent un passage en corbeille, et les policies ALL contrôlent aussi les INSERT.

-- 1. Un profil désactivé ne porte plus aucun rôle applicatif.
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() and status <> 'Désactivé' $$;

create or replace function public.current_department()
returns public.department_name
language sql stable security definer set search_path = public
as $$ select department from public.profiles where id = auth.uid() and status <> 'Désactivé' $$;

-- 2. Le périmètre exige désormais un profil actif : les rôles nuls ne
-- bénéficient plus de l'accès générique aux documents Public/Interne.
create or replace function public.can_access_scope(
  row_department public.department_name,
  row_confidentiality public.confidentiality_level
)
returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null
    and public.current_app_role() is not null
    and (
      public.current_app_role() in ('admin', 'archiviste', 'direction')
      or row_confidentiality in ('Public', 'Interne')
      or (row_confidentiality = 'Confidentiel'
          and (row_department = public.current_department() or public.current_app_role() = 'juriste'))
      or (row_confidentiality = 'Secret' and row_department = public.current_department())
    );
$$;

-- 3. La suppression SQL définitive d'un document exige qu'il soit en corbeille.
-- Le gel juridique reste prioritaire.
drop policy if exists documents_delete on public.documents;
create policy documents_delete on public.documents for delete to authenticated
  using (
    deleted_at is not null
    and not legal_hold
    and public.current_app_role() in ('admin', 'archiviste')
    and public.can_access_scope(department, confidentiality)
  );

-- Le binaire suit le même circuit : corbeille obligatoire, gel respecté,
-- périmètre contrôlé. L'application supprime le binaire avant la ligne SQL.
drop policy if exists archives_delete on storage.objects;
create policy archives_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'archives'
    and (
      (
        public.current_app_role() in ('admin', 'archiviste')
        and exists (
          select 1 from public.documents d
          where d.storage_path = storage.objects.name
            and d.deleted_at is not null
            and not d.legal_hold
            and public.can_access_scope(d.department, d.confidentiality)
        )
      )
      -- Échec d'un versement : l'auteur peut retirer son objet non rattaché.
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and not exists (
          select 1 from public.documents d where d.storage_path = storage.objects.name
        )
      )
    )
  );

-- Rollback strict d'un versement dont l'insertion de version a échoué.
-- La suppression hors corbeille est limitée au créateur, dans les 15 minutes,
-- et uniquement si aucune version n'a été enregistrée.
create or replace function public.rollback_failed_document(p_document_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentification requise.';
  end if;
  delete from public.documents d
  where d.id = p_document_id
    and d.created_by = auth.uid()
    and d.created_at > now() - interval '15 minutes'
    and d.deleted_at is null
    and not d.legal_hold
    and not exists (
      select 1 from public.document_versions v where v.document_id = d.id
    );
  if not found then
    raise exception 'Ce document ne peut pas être annulé automatiquement.';
  end if;
end;
$$;

revoke all on function public.rollback_failed_document(uuid) from public;
grant execute on function public.rollback_failed_document(uuid) to authenticated;

-- La corbeille doit rester lisible par les rôles qui la gèrent : sans cette
-- policy SELECT, la suppression du binaire d'un document mis à la corbeille
-- était refusée par le stockage avant même d'atteindre archives_delete.
drop policy if exists archives_read on storage.objects;
create policy archives_read on storage.objects for select to authenticated
  using (
    bucket_id = 'archives'
    and (
      exists (
        select 1 from public.documents d
        where d.storage_path = storage.objects.name
          and d.deleted_at is null
          and public.can_access_scope(d.department, d.confidentiality)
      )
      or (
        public.current_app_role() in ('admin', 'archiviste')
        and exists (
          select 1 from public.documents d
          where d.storage_path = storage.objects.name
            and d.deleted_at is not null
            and public.can_access_scope(d.department, d.confidentiality)
        )
      )
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and not exists (
          select 1 from public.documents d where d.storage_path = storage.objects.name
        )
      )
    )
  );

-- 4. Pour une policy FOR ALL, le contrôle de rôle doit figurer aussi dans
-- WITH CHECK ; sinon les INSERT ne vérifient que le USING implicite absent.
drop policy if exists alerts_write on public.alerts;
drop policy if exists alerts_insert on public.alerts;
create policy alerts_insert on public.alerts for insert to authenticated
  with check (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and public.can_access_scope(c.department, c.confidentiality)
    )
    and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur')
  );

drop policy if exists alerts_update on public.alerts;
create policy alerts_update on public.alerts for update to authenticated
  using (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and public.can_access_scope(c.department, c.confidentiality)
    )
    and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable')
  )
  with check (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and public.can_access_scope(c.department, c.confidentiality)
    )
    and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable')
  );

drop policy if exists alerts_delete on public.alerts;
create policy alerts_delete on public.alerts for delete to authenticated
  using (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and public.can_access_scope(c.department, c.confidentiality)
    )
    and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable')
  );

drop policy if exists obligations_write on public.contract_obligations;
create policy obligations_write on public.contract_obligations for all to authenticated
  using (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and public.can_access_scope(c.department, c.confidentiality)
    )
    and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable')
  )
  with check (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and public.can_access_scope(c.department, c.confidentiality)
    )
    and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable')
  );

-- 5. Les écritures liées à un document/contrat restent dans le périmètre
-- et sont réservées aux rôles qui alimentent le dossier.
drop policy if exists shares_write on public.shares;
create policy shares_write on public.shares for all to authenticated
  using (
    public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'direction')
    and exists (
      select 1 from public.documents d
      where d.id = document_id
        and public.can_access_scope(d.department, d.confidentiality)
    )
  )
  with check (
    public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'direction')
    and exists (
      select 1 from public.documents d
      where d.id = document_id
        and public.can_access_scope(d.department, d.confidentiality)
    )
  );

drop policy if exists versions_insert on public.document_versions;
create policy versions_insert on public.document_versions for insert to authenticated
  with check (
    public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur')
    and exists (
      select 1 from public.documents d
      where d.id = document_id
        and public.can_access_scope(d.department, d.confidentiality)
    )
  );

drop policy if exists history_insert on public.contract_history;
create policy history_insert on public.contract_history for insert to authenticated
  with check (
    exists (
      select 1 from public.contracts c
      where c.id = contract_id
        and public.can_access_scope(c.department, c.confidentiality)
        and (
          public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable')
          or (public.current_app_role() = 'collaborateur' and c.created_by = auth.uid())
        )
    )
  );

-- 6. Un compte désactivé peut encore lire son propre profil (pour afficher
-- son statut à la connexion), mais plus l'annuaire ni le journal d'audit.
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.current_app_role() is not null);

drop policy if exists audit_insert on public.audit_log;
create policy audit_insert on public.audit_log for insert to authenticated
  with check (
    public.current_app_role() is not null
    and (user_id is null or user_id = auth.uid())
  );