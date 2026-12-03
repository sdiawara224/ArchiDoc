-- ArchiDoc — durcissement sécurité
-- Corrige l'auto-promotion, les écritures hors habilitation et l'usurpation d'audit.

-- 1. Les nouveaux comptes n'héritent plus du service Direction générale.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  assigned_role public.app_role;
  display_name text;
begin
  display_name := coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1));
  if (select count(*) from public.profiles) = 0 then
    assigned_role := 'admin';
  else
    assigned_role := 'collaborateur';
  end if;
  insert into public.profiles (id, email, full_name, role, department, initials)
  values (
    new.id,
    new.email,
    display_name,
    assigned_role,
    null,
    upper(left(display_name, 1) || left(split_part(display_name, ' ', 2), 1))
  );
  return new;
end;
$$;

-- 2. Les insertions doivent respecter le périmètre d'habilitation.
drop policy if exists contracts_insert on public.contracts;
create policy contracts_insert on public.contracts for insert to authenticated
  with check (
    public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur')
    and public.can_access_scope(department, confidentiality)
  );

drop policy if exists documents_insert on public.documents;
create policy documents_insert on public.documents for insert to authenticated
  with check (
    public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur')
    and public.can_access_scope(department, confidentiality)
  );

-- 3. Un utilisateur ne peut pas modifier ses propres privilèges.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null
     and coalesce(public.current_app_role()::text, '') <> 'admin'
     and (
       new.role is distinct from old.role
       or new.department is distinct from old.department
       or new.status is distinct from old.status
       or new.email is distinct from old.email
       or new.two_factor is distinct from old.two_factor
     ) then
    raise exception 'Seul un administrateur peut modifier le rôle, le service, le statut, l’e-mail ou la 2FA.';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_privileges on public.profiles;
create trigger profiles_protect_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();

-- 4. Le journal d'audit prend l'identité et l'horodatage côté serveur.
create or replace function public.secure_audit_entry()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  actor_name text;
  actor_role text;
  forwarded_ip text;
begin
  new.occurred_at := now();
  if auth.uid() is not null then
    new.user_id := auth.uid();
    select p.full_name, p.role::text
      into actor_name, actor_role
      from public.profiles p
     where p.id = auth.uid();
    new.user_name := coalesce(actor_name, 'Utilisateur');
    new.role := coalesce(actor_role, 'inconnu');
  end if;
  begin
    forwarded_ip := nullif(
      btrim(split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1)),
      ''
    );
  exception when others then
    forwarded_ip := null;
  end;
  if forwarded_ip is not null then
    new.ip := forwarded_ip;
  end if;
  return new;
end;
$$;

drop trigger if exists audit_secure_entry on public.audit_log;
create trigger audit_secure_entry
  before insert on public.audit_log
  for each row execute function public.secure_audit_entry();

revoke update, delete on public.audit_log from anon, authenticated;

-- 5. Les gels juridiques bloquent la mise à la corbeille et sont protégés.
create or replace function public.protect_legal_hold()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.legal_hold is distinct from old.legal_hold
     and auth.uid() is not null
     and coalesce(public.current_app_role()::text, '') not in ('admin', 'archiviste', 'juriste', 'responsable') then
    raise exception 'Seul un profil habilité peut modifier un gel juridique.';
  end if;
  if new.deleted_at is not null and old.deleted_at is null and old.legal_hold then
    raise exception 'Un document sous gel juridique ne peut pas être mis à la corbeille.';
  end if;
  return new;
end;
$$;

drop trigger if exists documents_protect_legal_hold on public.documents;
create trigger documents_protect_legal_hold
  before update on public.documents
  for each row execute function public.protect_legal_hold();

-- 6. La corbeille reste consultable par les profils autorisés.
drop policy if exists documents_select_trash on public.documents;
create policy documents_select_trash on public.documents for select to authenticated
  using (deleted_at is not null and public.current_app_role() in ('admin', 'archiviste'));