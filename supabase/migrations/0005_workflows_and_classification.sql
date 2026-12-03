-- ArchiDoc — circuits de validation (workflows) et plan de classement personnalisable

create table if not exists public.workflow_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null,
  title text not null,
  requester_id uuid references public.profiles(id) on delete set null,
  requester_name text not null,
  requester_initials text not null default 'AD',
  requester_color text not null default 'from-brand-400 to-brand-500',
  department public.department_name not null default 'Juridique',
  document_id uuid references public.documents(id) on delete set null,
  contract_id uuid references public.contracts(id) on delete set null,
  amount numeric(18,2) not null default 0,
  current_step integer not null default 4 check (current_step between 1 and 7),
  step_label text not null default 'Validation',
  priority public.alert_priority not null default 'Normale',
  due_date date not null default (current_date + 3),
  status text not null default 'En attente' check (status in ('En attente', 'Validée', 'Modifications demandées')),
  last_comment text,
  comments_count integer not null default 0,
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workflow_requests_status_idx on public.workflow_requests(status);
create index if not exists workflow_requests_due_idx on public.workflow_requests(due_date);

drop trigger if exists workflow_requests_updated_at on public.workflow_requests;
create trigger workflow_requests_updated_at before update on public.workflow_requests
  for each row execute function public.set_updated_at();

create table if not exists public.workflow_rules (
  id uuid primary key default gen_random_uuid(),
  amount_range text not null,
  validators text not null,
  steps_label text not null,
  delay_label text not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.classification_plans (
  code text primary key check (code ~ '^[A-Z0-9]{2,8}$'),
  label text not null,
  retention text not null default '10 ans',
  children text[] not null default '{}',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.workflow_requests enable row level security;
alter table public.workflow_rules enable row level security;
alter table public.classification_plans enable row level security;

drop policy if exists workflow_requests_select on public.workflow_requests;
create policy workflow_requests_select on public.workflow_requests for select to authenticated
  using (
    public.current_app_role() in ('admin', 'archiviste', 'direction', 'juriste', 'responsable')
    or (public.current_app_role() is not null and (requester_id = auth.uid() or department = public.current_department()))
  );

drop policy if exists workflow_requests_insert on public.workflow_requests;
create policy workflow_requests_insert on public.workflow_requests for insert to authenticated
  with check (
    public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'collaborateur', 'direction')
    and (requester_id is null or requester_id = auth.uid())
  );

drop policy if exists workflow_requests_update on public.workflow_requests;
create policy workflow_requests_update on public.workflow_requests for update to authenticated
  using (public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'direction'))
  with check (public.current_app_role() in ('admin', 'archiviste', 'juriste', 'responsable', 'direction'));

drop policy if exists workflow_requests_delete on public.workflow_requests;
create policy workflow_requests_delete on public.workflow_requests for delete to authenticated
  using (public.current_app_role() in ('admin', 'archiviste'));

drop policy if exists workflow_rules_select on public.workflow_rules;
create policy workflow_rules_select on public.workflow_rules for select to authenticated
  using (public.current_app_role() is not null);

drop policy if exists workflow_rules_write on public.workflow_rules;
create policy workflow_rules_write on public.workflow_rules for all to authenticated
  using (public.current_app_role() in ('admin', 'juriste', 'direction'))
  with check (public.current_app_role() in ('admin', 'juriste', 'direction'));

drop policy if exists classification_plans_select on public.classification_plans;
create policy classification_plans_select on public.classification_plans for select to authenticated
  using (public.current_app_role() is not null);

drop policy if exists classification_plans_write on public.classification_plans;
create policy classification_plans_write on public.classification_plans for all to authenticated
  using (public.current_app_role() in ('admin', 'archiviste'))
  with check (public.current_app_role() in ('admin', 'archiviste'));

insert into public.workflow_rules (amount_range, validators, steps_label, delay_label)
select v.amount_range, v.validators, v.steps_label, v.delay_label
from (
  values
    ('Moins de 50 M GNF', 'Responsable de service', '2 étapes', '24 h'),
    ('50 M à 500 M GNF', 'Responsable + Juriste', '3 étapes', '48 h'),
    ('500 M à 2 Md GNF', 'Direction financière + Juriste', '4 étapes', '72 h'),
    ('Plus de 2 Md GNF', 'Direction générale', '5 étapes', '5 jours')
) as v(amount_range, validators, steps_label, delay_label)
where not exists (select 1 from public.workflow_rules);
