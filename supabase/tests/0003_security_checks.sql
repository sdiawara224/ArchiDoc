-- Contrôles transactionnels de la migration 0003.
-- À exécuter avec un rôle propriétaire ; toutes les données sont annulées.
begin;
-- Le test cible les policies RLS ; le trigger Supabase de protection contre
-- les suppressions directes doit donc être neutralisé pour cette transaction.
select set_config('storage.allow_delete_query', 'true', true);
create temporary table if not exists check_results(name text, ok boolean, detail text) on commit drop;
grant insert, select on check_results to authenticated;

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'collab@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'archiviste@test.local'),
  ('33333333-3333-3333-3333-333333333333', 'juriste@test.local'),
  ('44444444-4444-4444-4444-444444444444', 'desactive@test.local');

insert into public.profiles (id, email, full_name, role, department, status)
values
  ('11111111-1111-1111-1111-111111111111', 'collab@test.local', 'Collab Test', 'collaborateur', 'Juridique', 'Actif'),
  ('22222222-2222-2222-2222-222222222222', 'archiviste@test.local', 'Archiviste Test', 'archiviste', 'Juridique', 'Actif'),
  ('33333333-3333-3333-3333-333333333333', 'juriste@test.local', 'Juriste Test', 'juriste', 'Juridique', 'Actif'),
  ('44444444-4444-4444-4444-444444444444', 'desactive@test.local', 'Compte Désactivé', 'collaborateur', 'Juridique', 'Désactivé');

insert into public.contracts (id, reference, title, category, party, department, starts_at, end_date, notice_deadline, confidentiality, created_by)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'TEST-CTR-1', 'Contrat test', 'Client', 'Tiers', 'Juridique', current_date, current_date + 30, current_date + 1, 'Confidentiel', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'TEST-CTR-2', 'Contrat tiers', 'Client', 'Tiers', 'Juridique', current_date, current_date + 30, current_date + 1, 'Confidentiel', '33333333-3333-3333-3333-333333333333');

insert into public.documents (id, reference, title, type, department, confidentiality, hash, legal_hold, deleted_at, storage_path)
values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'TEST-DOC-ACTIF', 'Document actif', 'Contrat', 'Juridique', 'Confidentiel', 'h1', false, null, 'tests/actif.pdf'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'TEST-DOC-CORBEILLE', 'Document corbeille', 'Contrat', 'Juridique', 'Confidentiel', 'h2', false, now(), 'tests/corbeille.pdf'),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'TEST-DOC-GEL', 'Document gelé', 'Contrat', 'Juridique', 'Confidentiel', 'h3', true, now(), null);

insert into storage.buckets (id, name, public) values ('archives', 'archives', false) on conflict (id) do nothing;
insert into storage.objects (bucket_id, name, owner) values
  ('archives', 'tests/actif.pdf', '22222222-2222-2222-2222-222222222222'),
  ('archives', 'tests/corbeille.pdf', '22222222-2222-2222-2222-222222222222'),
  ('archives', '11111111-1111-1111-1111-111111111111/orphelin.pdf', '11111111-1111-1111-1111-111111111111');

-- Trois documents pour le rollback d'un versement : récent sans version,
-- récent avec version, et ancien sans version.
insert into public.documents (id, reference, title, type, department, confidentiality, hash, created_by, created_at)
values
  ('bbbbbbbb-0000-0000-0000-000000000004', 'TEST-ROLLBACK', 'Rollback récent', 'Contrat', 'Juridique', 'Confidentiel', 'h4', '11111111-1111-1111-1111-111111111111', now()),
  ('bbbbbbbb-0000-0000-0000-000000000005', 'TEST-VERSIONED', 'Rollback avec version', 'Contrat', 'Juridique', 'Confidentiel', 'h5', '11111111-1111-1111-1111-111111111111', now()),
  ('bbbbbbbb-0000-0000-0000-000000000006', 'TEST-OLD', 'Rollback ancien', 'Contrat', 'Juridique', 'Confidentiel', 'h6', '11111111-1111-1111-1111-111111111111', now() - interval '20 minutes');
insert into public.document_versions (document_id, version, hash)
values ('bbbbbbbb-0000-0000-0000-000000000005', 1, 'h5');

-- Le document gelé part d'un état actif afin que le trigger voie la transition.
update public.documents set deleted_at = null where id = 'bbbbbbbb-0000-0000-0000-000000000003';

create or replace function pg_temp.as_user(uid uuid)
returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end;
$$;

-- Compte désactivé : aucun document et seul son propre profil.
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
do $$ begin
  if (select count(*) from public.documents) = 0 and (select count(*) from public.profiles) = 1 then
    insert into check_results values ('compte désactivé sans périmètre', true, 'documents=0, profils=1');
  else
    insert into check_results values ('compte désactivé sans périmètre', false, 'documents=' || (select count(*) from public.documents) || ', profils=' || (select count(*) from public.profiles));
  end if;
end $$;

-- Le collaborateur peut créer le contrat et ses alertes ; la modification
-- et la suppression des alertes restent réservées aux rôles de gestion.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
do $$ declare n integer; begin
  insert into public.alerts (contract_id, kind, due_date, message) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Préavis', current_date, 'test collaborateur');
  insert into check_results values ('collaborateur crée une alerte à la création', true, 'insertion acceptée');
  update public.alerts set treated = true where message = 'test collaborateur';
  get diagnostics n = row_count;
  insert into check_results values ('collaborateur ne modifie pas les alertes', n = 0, 'lignes=' || n);
  delete from public.alerts where message = 'test collaborateur';
  get diagnostics n = row_count;
  insert into check_results values ('collaborateur ne supprime pas les alertes', n = 0, 'lignes=' || n);

  insert into public.contract_history (contract_id, label, author) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Création par collaborateur', 'Collab Test');
  insert into check_results values ('collaborateur historise son contrat', true, 'insertion acceptée');

  begin
    insert into public.contract_history (contract_id, label, author) values ('aaaaaaaa-0000-0000-0000-000000000002', 'Historique interdit', 'Collab Test');
    insert into check_results values ('collaborateur n''historise pas le contrat d''un tiers', false, 'insertion acceptée');
  exception when others then
    insert into check_results values ('collaborateur n''historise pas le contrat d''un tiers', true, sqlerrm);
  end;
end $$;

select pg_temp.as_user('33333333-3333-3333-3333-333333333333');
do $$ begin
  begin
    insert into public.alerts (contract_id, kind, due_date, message) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Préavis', current_date, 'test juriste');
    insert into check_results values ('juriste crée une alerte dans son périmètre', true, 'insertion acceptée');
  exception when others then
    insert into check_results values ('juriste crée une alerte dans son périmètre', false, sqlerrm);
  end;
end $$;

-- Rollback d'un versement : objet orphelin retirable par son auteur et
-- document récent sans version annulable ; version ou ancienneté refusées.
select pg_temp.as_user('11111111-1111-1111-1111-111111111111');
do $$ declare n integer; begin
  select count(*) into n from storage.objects where bucket_id = 'archives' and name = '11111111-1111-1111-1111-111111111111/orphelin.pdf';
  insert into check_results values ('objet orphelin lisible par son auteur', n = 1, 'objets=' || n);
  delete from storage.objects where bucket_id = 'archives' and name = '11111111-1111-1111-1111-111111111111/orphelin.pdf';
  get diagnostics n = row_count;
  insert into check_results values ('objet orphelin supprimable par son auteur', n = 1, 'objets=' || n);

  perform public.rollback_failed_document('bbbbbbbb-0000-0000-0000-000000000004');
  select count(*) into n from public.documents where id = 'bbbbbbbb-0000-0000-0000-000000000004';
  insert into check_results values ('rollback document récent sans version', n = 0, 'documents=' || n);

  begin
    perform public.rollback_failed_document('bbbbbbbb-0000-0000-0000-000000000005');
    insert into check_results values ('rollback refusé si version existante', false, 'suppression acceptée');
  exception when others then
    insert into check_results values ('rollback refusé si version existante', true, sqlerrm);
  end;

  begin
    perform public.rollback_failed_document('bbbbbbbb-0000-0000-0000-000000000006');
    insert into check_results values ('rollback refusé après 15 minutes', false, 'suppression acceptée');
  exception when others then
    insert into check_results values ('rollback refusé après 15 minutes', true, sqlerrm);
  end;
end $$;

-- Suppression définitive : archiviste ne peut pas détruire un document actif.
select pg_temp.as_user('22222222-2222-2222-2222-222222222222');
do $$ declare n integer; begin
  delete from public.documents where id = 'bbbbbbbb-0000-0000-0000-000000000001';
  get diagnostics n = row_count;
  insert into check_results values ('document actif non destructible hors corbeille', n = 0, 'lignes=' || n);
end $$;

-- Le binaire d'un document actif est également protégé.
do $$ declare n integer; begin
  delete from storage.objects where bucket_id = 'archives' and name = 'tests/actif.pdf';
  get diagnostics n = row_count;
  insert into check_results values ('binaire actif non destructible hors corbeille', n = 0, 'objets=' || n);
end $$;

-- Gel juridique : impossible de mettre en corbeille ni de détruire.
do $$ declare n integer; begin
  begin
    update public.documents set deleted_at = null where id = 'bbbbbbbb-0000-0000-0000-000000000003';
    update public.documents set deleted_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000003';
    insert into check_results values ('gel bloque la mise à la corbeille', false, 'mise à jour acceptée');
  exception when others then
    insert into check_results values ('gel bloque la mise à la corbeille', true, sqlerrm);
  end;
  delete from public.documents where id = 'bbbbbbbb-0000-0000-0000-000000000003';
  get diagnostics n = row_count;
  insert into check_results values ('gel bloque la suppression définitive', n = 0, 'lignes=' || n);
end $$;

-- Document réellement en corbeille : binaire puis ligne supprimables par l'archiviste.
do $$ declare n integer; begin
  delete from storage.objects where bucket_id = 'archives' and name = 'tests/corbeille.pdf';
  get diagnostics n = row_count;
  insert into check_results values ('binaire de corbeille supprimable', n = 1, 'objets=' || n);
  delete from public.documents where id = 'bbbbbbbb-0000-0000-0000-000000000002';
  get diagnostics n = row_count;
  insert into check_results values ('document de corbeille supprimable', n = 1, 'lignes=' || n);
end $$;

-- Annuaire et audit : le compte désactivé ne peut pas usurper une identité.
select pg_temp.as_user('44444444-4444-4444-4444-444444444444');
do $$ begin
  begin
    insert into public.audit_log (user_id, user_name, role, action, target, target_ref) values ('44444444-4444-4444-4444-444444444444', 'Compte Désactivé', 'collaborateur', 'Création', 'test', 'test');
    insert into check_results values ('compte désactivé ne journalise pas', false, 'insertion acceptée');
  exception when others then
    insert into check_results values ('compte désactivé ne journalise pas', true, sqlerrm);
  end;
end $$;

select set_config('role', 'postgres', true);
select * from check_results order by name;
rollback;
