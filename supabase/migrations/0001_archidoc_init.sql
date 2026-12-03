-- ArchiDoc — schéma initial Supabase
-- Authentification, habilitations, documents, contrats, alertes et audit immuable.

create extension if not exists pgcrypto;

create type public.app_role as enum (
  'admin', 'archiviste', 'juriste', 'responsable', 'collaborateur', 'direction', 'auditeur'
);
create type public.department_name as enum (
  'Direction générale', 'Finances & comptabilité', 'Ressources humaines', 'Juridique',
  'Achats', 'Commercial', 'Technique & projets', 'Administration'
);
create type public.confidentiality_level as enum ('Public', 'Interne', 'Confidentiel', 'Secret');
create type public.document_type as enum (
  'Contrat', 'Avenant', 'Facture', 'Courrier', 'Rapport', 'Pièce comptable',
  'Dossier du personnel', 'Plan', 'Procédure'
);
create type public.lifecycle_state as enum (
  'Actif', 'Archive intermédiaire', 'Conservation définitive', 'À détruire'
);
create type public.contract_status as enum (
  'Brouillon', 'En validation', 'En attente de signature', 'Actif', 'À renouveler',
  'Expiré', 'Résilié', 'Archivé'
);
create type public.contract_category as enum (
  'Client', 'Fournisseur', 'Travail', 'Bail', 'Assurance', 'Maintenance', 'Partenariat'
);
create type public.renewal_type as enum ('Tacite', 'Expresse', 'Sans reconduction');
create type public.alert_kind as enum ('Préavis', 'Échéance', 'Validation', 'Obligation');
create type public.alert_priority as enum ('Critique', 'Haute', 'Normale');
create type public.audit_action as enum (
  'Consultation', 'Téléchargement', 'Modification', 'Création', 'Suppression',
  'Validation', 'Impression', 'Partage', 'Connexion'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  role public.app_role not null default 'collaborateur',
  department public.department_name,
  initials text not null default 'AD',
  color text not null default 'from-indigo-500 to-violet-600',
  status text not null default 'Actif' check (status in ('Actif', 'Désactivé', 'Invité')),
  two_factor boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  title text not null,
  category public.contract_category not null,
  party text not null,
  department public.department_name not null,
  manager text not null default '',
  amount numeric(18,2) not null default 0,
  currency text not null default 'GNF' check (currency in ('GNF', 'EUR', 'USD')),
  payment_terms text not null default '',
  signed_at date,
  starts_at date not null,
  duration_months integer not null default 12,
  end_date date not null,
  renewal public.renewal_type not null default 'Tacite',
  notice_days integer not null default 30,
  notice_deadline date not null,
  status public.contract_status not null default 'Brouillon',
  confidentiality public.confidentiality_level not null default 'Interne',
  penalties text,
  guarantees text,
  avenants integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.contract_obligations (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  label text not null,
  due_date date not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.contract_history (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  entry_date date not null default current_date,
  label text not null,
  author text not null default '',
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  title text not null,
  type public.document_type not null,
  department public.department_name not null,
  doc_date date not null default current_date,
  author text not null default '',
  party text not null default '',
  confidentiality public.confidentiality_level not null default 'Interne',
  retention text not null default '10 ans',
  lifecycle public.lifecycle_state not null default 'Actif',
  size bigint not null default 0,
  format text not null default 'PDF/A',
  version integer not null default 1,
  hash text not null,
  tags text[] not null default '{}',
  paper_location text,
  contract_id uuid references public.contracts(id) on delete set null,
  ocr boolean not null default false,
  storage_path text,
  legal_hold boolean not null default false,
  deleted_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  version integer not null,
  storage_path text,
  size bigint not null default 0,
  hash text not null,
  note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (document_id, version)
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  kind public.alert_kind not null,
  due_date date not null,
  message text not null,
  priority public.alert_priority not null default 'Normale',
  treated boolean not null default false,
  channels text[] not null default '{Application}',
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  user_id uuid references public.profiles(id) on delete set null,
  user_name text not null,
  role text not null,
  action public.audit_action not null,
  target text not null,
  target_ref text not null,
  ip text not null default '',
  result text not null default 'Succès' check (result in ('Succès', 'Refusé'))
);

create table public.shares (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(18), 'hex'),
  expires_at timestamptz not null,
  password_required boolean not null default true,
  allow_download boolean not null default false,
  revoked boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index documents_department_idx on public.documents(department);
create index documents_type_idx on public.documents(type);
create index documents_lifecycle_idx on public.documents(lifecycle);
create index documents_contract_idx on public.documents(contract_id);
create index documents_date_idx on public.documents(doc_date desc);
create index contracts_department_idx on public.contracts(department);
create index contracts_status_idx on public.contracts(status);
create index contracts_end_date_idx on public.contracts(end_date);
create index alerts_contract_idx on public.alerts(contract_id);
create index alerts_treated_idx on public.alerts(treated);
create index audit_occurred_idx on public.audit_log(occurred_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger contracts_updated_at before update on public.contracts
  for each row execute function public.set_updated_at();
create trigger documents_updated_at before update on public.documents
  for each row execute function public.set_updated_at();

create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.current_department()
returns public.department_name
language sql stable security definer set search_path = public
as $$ select department from public.profiles where id = auth.uid() $$;

create or replace function public.can_access_scope(
  row_department public.department_name,
  row_confidentiality public.confidentiality_level
)
returns boolean
language sql stable security definer set search_path = public
as $$
  select auth.uid() is not null and (
    public.current_app_role() in ('admin', 'archiviste', 'direction')
    or row_confidentiality in ('Public', 'Interne')
    or (row_confidentiality = 'Confidentiel'
        and (row_department = public.current_department() or public.current_app_role() = 'juriste'))
    or (row_confidentiality = 'Secret' and row_department = public.current_department())
  );
$$;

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
    'Direction générale',
    upper(left(display_name, 1) || left(split_part(display_name, ' ', 2), 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.contracts enable row level security;
alter table public.contract_obligations enable row level security;
alter table public.contract_history enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.alerts enable row level security;
alter table public.audit_log enable row level security;
alter table public.shares enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid() or public.current_app_role() = 'admin')
  with check (id = auth.uid() or public.current_app_role() = 'admin');
create policy profiles_admin_insert on public.profiles for insert to authenticated
  with check (public.current_app_role() = 'admin');

create policy contracts_select on public.contracts for select to authenticated
  using (public.can_access_scope(department, confidentiality));
create policy contracts_insert on public.contracts for insert to authenticated
  with check (public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur'));
create policy contracts_update on public.contracts for update to authenticated
  using (public.can_access_scope(department, confidentiality)
         and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable'))
  with check (public.can_access_scope(department, confidentiality));
create policy contracts_delete on public.contracts for delete to authenticated
  using (public.current_app_role() in ('admin', 'archiviste') and public.can_access_scope(department, confidentiality));

create policy obligations_select on public.contract_obligations for select to authenticated
  using (exists (select 1 from public.contracts c where c.id = contract_id
                 and public.can_access_scope(c.department, c.confidentiality)));
create policy obligations_write on public.contract_obligations for all to authenticated
  using (exists (select 1 from public.contracts c where c.id = contract_id
                 and public.can_access_scope(c.department, c.confidentiality))
         and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable'))
  with check (exists (select 1 from public.contracts c where c.id = contract_id
                      and public.can_access_scope(c.department, c.confidentiality)));

create policy history_select on public.contract_history for select to authenticated
  using (exists (select 1 from public.contracts c where c.id = contract_id
                 and public.can_access_scope(c.department, c.confidentiality)));
create policy history_insert on public.contract_history for insert to authenticated
  with check (exists (select 1 from public.contracts c where c.id = contract_id
                      and public.can_access_scope(c.department, c.confidentiality)));

create policy documents_select on public.documents for select to authenticated
  using (deleted_at is null and public.can_access_scope(department, confidentiality));
create policy documents_insert on public.documents for insert to authenticated
  with check (public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur'));
create policy documents_update on public.documents for update to authenticated
  using (public.can_access_scope(department, confidentiality)
         and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur'))
  with check (public.can_access_scope(department, confidentiality));
create policy documents_delete on public.documents for delete to authenticated
  using (not legal_hold and public.current_app_role() in ('admin', 'archiviste')
         and public.can_access_scope(department, confidentiality));

create policy versions_select on public.document_versions for select to authenticated
  using (exists (select 1 from public.documents d where d.id = document_id
                 and public.can_access_scope(d.department, d.confidentiality)));
create policy versions_insert on public.document_versions for insert to authenticated
  with check (exists (select 1 from public.documents d where d.id = document_id
                      and public.can_access_scope(d.department, d.confidentiality)));

create policy alerts_select on public.alerts for select to authenticated
  using (exists (select 1 from public.contracts c where c.id = contract_id
                 and public.can_access_scope(c.department, c.confidentiality)));
create policy alerts_write on public.alerts for all to authenticated
  using (exists (select 1 from public.contracts c where c.id = contract_id
                 and public.can_access_scope(c.department, c.confidentiality))
         and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable'))
  with check (exists (select 1 from public.contracts c where c.id = contract_id
                      and public.can_access_scope(c.department, c.confidentiality)));

create policy audit_insert on public.audit_log for insert to authenticated
  with check (user_id is null or user_id = auth.uid());
create policy audit_select on public.audit_log for select to authenticated
  using (public.current_app_role() in ('admin', 'auditeur', 'direction'));
-- Aucun droit UPDATE/DELETE : le journal est append-only.

create policy shares_select on public.shares for select to authenticated
  using (exists (select 1 from public.documents d where d.id = document_id
                 and public.can_access_scope(d.department, d.confidentiality)));
create policy shares_write on public.shares for all to authenticated
  using (public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'direction'))
  with check (public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'direction'));

insert into storage.buckets (id, name, public, file_size_limit)
values ('archives', 'archives', false, 104857600)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

create policy archives_read on storage.objects for select to authenticated
  using (
    bucket_id = 'archives'
    and exists (
      select 1 from public.documents d
      where d.storage_path = storage.objects.name
        and d.deleted_at is null
        and public.can_access_scope(d.department, d.confidentiality)
    )
  );

create policy archives_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'archives'
    and auth.uid()::text = (storage.foldername(name))[1]
    and public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur')
  );

create policy archives_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'archives'
    and public.current_app_role() in ('admin', 'archiviste')
    and exists (
      select 1 from public.documents d
      where d.storage_path = storage.objects.name and not d.legal_hold
    )
  );