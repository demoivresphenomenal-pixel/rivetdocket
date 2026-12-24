-- RivetDocket Neon PostgreSQL baseline
-- DRAFT MIGRATION: review and test on an isolated Neon branch before applying.
-- This schema intentionally does not depend on Supabase auth.users, auth.uid(),
-- Supabase roles, PostgREST, or Supabase Storage.

create extension if not exists pgcrypto;

create type public.member_role as enum ('owner', 'admin', 'compliance_manager', 'viewer');
create type public.obligation_status as enum ('active', 'pending', 'expired', 'waived');
create type public.obligation_kind as enum ('statutory_deadline', 'document_expiry', 'tender_requirement', 'internal_control');
create type public.tender_status as enum ('draft', 'assembling', 'ready', 'submitted', 'archived');
create type public.reminder_status as enum ('sent', 'failed', 'skipped');

-- Neon Auth user IDs are treated as opaque text identifiers. Do not assume UUID.
create table public.profiles (
  user_id text primary key,
  email text not null,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  registration_number text,
  country_code char(2) not null default 'KE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id text not null references public.profiles(user_id) on delete cascade,
  role public.member_role not null default 'viewer',
  joined_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index organization_members_user_idx on public.organization_members(user_id, joined_at);

create table public.contractors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  legal_name text not null,
  registration_number text,
  contact_email text,
  contact_phone text,
  created_by text references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.obligations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contractor_id uuid references public.contractors(id) on delete set null,
  name text not null,
  kind public.obligation_kind not null,
  category text not null,
  issuing_authority text,
  reference_number text,
  issue_date date,
  due_date date,
  expiry_date date,
  renewal_window_days integer not null default 30 check (renewal_window_days between 0 and 365),
  status public.obligation_status not null default 'pending',
  source_url text,
  source_published_at date,
  source_effective_at date,
  source_verified_at date,
  source_notes text,
  notes text,
  created_by text references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_date is not null or expiry_date is not null or kind = 'internal_control')
);
create index obligations_org_due_idx on public.obligations(organization_id, due_date);
create index obligations_org_expiry_idx on public.obligations(organization_id, expiry_date);
create index obligations_org_status_idx on public.obligations(organization_id, status);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  obligation_id uuid references public.obligations(id) on delete set null,
  contractor_id uuid references public.contractors(id) on delete set null,
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 4194304),
  sha256 text,
  uploaded_by text references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, storage_path)
);
create index documents_org_obligation_idx on public.documents(organization_id, obligation_id);

create table public.tender_packs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  employer text,
  tender_reference text,
  submission_deadline timestamptz,
  status public.tender_status not null default 'draft',
  generated_storage_path text,
  generated_filename text,
  generated_sha256 text,
  generated_at timestamptz,
  created_by text references public.profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tender_packs_org_deadline_idx on public.tender_packs(organization_id, submission_deadline);

create table public.tender_pack_items (
  tender_pack_id uuid not null references public.tender_packs(id) on delete cascade,
  obligation_id uuid not null references public.obligations(id) on delete restrict,
  position integer not null default 0,
  required boolean not null default true,
  primary key (tender_pack_id, obligation_id)
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id text references public.profiles(user_id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_events_org_created_idx on public.audit_events(organization_id, created_at desc);

create table public.reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  obligation_id uuid not null references public.obligations(id) on delete cascade,
  reminder_type text not null check (reminder_type in ('expiry_30_day','expiry_7_day','expiry_1_day','deadline_7_day','deadline_1_day')),
  scheduled_for date not null,
  recipient_email text not null,
  status public.reminder_status not null,
  provider_message_id text,
  error_message text,
  created_at timestamptz not null default now(),
  unique (obligation_id, reminder_type, scheduled_for, recipient_email)
);
create index reminder_deliveries_org_created_idx on public.reminder_deliveries(organization_id, created_at desc);

-- Every authenticated server request must set app.user_id inside the same SQL
-- transaction that performs its queries. Use SET LOCAL / set_config(..., true).
-- Never set this as a session-wide setting on a pooled connection.
create or replace function public.app_current_user_id()
returns text
language sql
stable
as $$
  select nullif(current_setting('app.user_id', true), '');
$$;

create or replace function public.app_is_org_member(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = public.app_current_user_id()
  );
$$;

create or replace function public.app_has_org_role(target_org uuid, allowed public.member_role[])
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = public.app_current_user_id()
      and m.role = any(allowed)
  );
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger organizations_touch before update on public.organizations for each row execute function public.touch_updated_at();
create trigger contractors_touch before update on public.contractors for each row execute function public.touch_updated_at();
create trigger obligations_touch before update on public.obligations for each row execute function public.touch_updated_at();
create trigger tender_packs_touch before update on public.tender_packs for each row execute function public.touch_updated_at();

-- Audit actor is derived from the transaction context, never from client-supplied row data.
create or replace function public.write_audit_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  row_data jsonb;
  org_id uuid;
  row_id text;
  action_name text;
  entity_name text := tg_table_name;
  summary text;
begin
  if tg_op = 'DELETE' then
    row_data := to_jsonb(old);
    action_name := tg_table_name || '.deleted';
  else
    row_data := to_jsonb(new);
    action_name := tg_table_name || case when tg_op = 'INSERT' then '.created' else '.updated' end;
  end if;

  org_id := nullif(row_data ->> 'organization_id', '')::uuid;
  row_id := row_data ->> 'id';

  if tg_table_name = 'tender_pack_items' then
    row_id := row_data ->> 'tender_pack_id';
    select p.organization_id into org_id
      from public.tender_packs p
      where p.id = (row_data ->> 'tender_pack_id')::uuid;
  end if;

  summary := coalesce(row_data ->> 'name', row_data ->> 'title', row_data ->> 'original_filename', '');
  if org_id is not null then
    insert into public.audit_events(organization_id, actor_id, action, entity_type, entity_id, metadata)
    values (org_id, public.app_current_user_id(), action_name, entity_name, row_id,
      jsonb_build_object('summary', summary));
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger audit_obligations after insert or update or delete on public.obligations for each row execute function public.write_audit_event();
create trigger audit_documents after insert or update or delete on public.documents for each row execute function public.write_audit_event();
create trigger audit_tender_packs after insert or update or delete on public.tender_packs for each row execute function public.write_audit_event();
create trigger audit_tender_pack_items after insert or update or delete on public.tender_pack_items for each row execute function public.write_audit_event();

-- Atomic tenant bootstrap. Caller identity must have been verified by Neon Auth
-- and injected into app.user_id by the trusted server transaction wrapper.
create or replace function public.create_organization(org_name text, org_registration_number text default null)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  caller_id text := public.app_current_user_id();
  new_org_id uuid;
begin
  if caller_id is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.profiles p where p.user_id = caller_id) then
    raise exception 'User profile must exist before creating an organization';
  end if;
  -- Enforce the V1 one-workspace bootstrap inside the privileged function.
  -- This prevents concurrent/replayed requests from creating duplicate workspaces.
  if exists (select 1 from public.organization_members m where m.user_id = caller_id) then
    raise exception 'User already belongs to an organization';
  end if;
  if org_name is null or char_length(trim(org_name)) < 2 or char_length(trim(org_name)) > 160 then
    raise exception 'Organization name must be between 2 and 160 characters';
  end if;
  insert into public.organizations(name, registration_number)
  values (trim(org_name), nullif(trim(org_registration_number), ''))
  returning id into new_org_id;
  insert into public.organization_members(organization_id, user_id, role)
  values (new_org_id, caller_id, 'owner');
  insert into public.audit_events(organization_id, actor_id, action, entity_type, entity_id)
  values (new_org_id, caller_id, 'organization.created', 'organization', new_org_id::text);
  return new_org_id;
end;
$$;

-- Atomic tender selection. The server wrapper must establish verified user context.
create or replace function public.replace_tender_pack_items(p_tender_pack_id uuid, p_obligation_ids uuid[])
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  org_id uuid;
  requested_count integer := coalesce(array_length(p_obligation_ids, 1), 0);
  valid_count integer;
begin
  select p.organization_id into org_id
  from public.tender_packs p
  where p.id = p_tender_pack_id;

  if org_id is null then raise exception 'Tender pack not found'; end if;
  if not public.app_has_org_role(org_id, array['owner','admin','compliance_manager']::public.member_role[]) then
    raise exception 'Insufficient permissions';
  end if;

  select count(distinct o.id) into valid_count
  from public.obligations o
  where o.organization_id = org_id
    and o.id = any(coalesce(p_obligation_ids, array[]::uuid[]));

  if valid_count <> requested_count then
    raise exception 'One or more selected obligations do not belong to this organisation';
  end if;

  delete from public.tender_pack_items where tender_pack_id = p_tender_pack_id;
  insert into public.tender_pack_items(tender_pack_id, obligation_id, position, required)
  select p_tender_pack_id, selected.id, selected.ordinality::integer - 1, true
  from unnest(coalesce(p_obligation_ids, array[]::uuid[])) with ordinality as selected(id, ordinality);
end;
$$;

-- Row Level Security: application runtime must not own these tables and must not
-- have BYPASSRLS. Migration/owner role is reserved for schema administration.
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.contractors enable row level security;
alter table public.obligations enable row level security;
alter table public.documents enable row level security;
alter table public.tender_packs enable row level security;
alter table public.tender_pack_items enable row level security;
alter table public.audit_events enable row level security;
alter table public.reminder_deliveries enable row level security;

create policy profile_self_select on public.profiles for select
  using (user_id = public.app_current_user_id());
create policy profile_self_insert on public.profiles for insert
  with check (user_id = public.app_current_user_id());
create policy profile_self_update on public.profiles for update
  using (user_id = public.app_current_user_id())
  with check (user_id = public.app_current_user_id());

create policy organization_member_select on public.organizations for select
  using (public.app_is_org_member(id));
create policy organization_admin_update on public.organizations for update
  using (public.app_has_org_role(id, array['owner','admin']::public.member_role[]))
  with check (public.app_has_org_role(id, array['owner','admin']::public.member_role[]));

create policy member_select_memberships on public.organization_members for select
  using (public.app_is_org_member(organization_id));
create policy owner_manage_memberships on public.organization_members for all
  using (public.app_has_org_role(organization_id, array['owner']::public.member_role[]))
  with check (public.app_has_org_role(organization_id, array['owner']::public.member_role[]));

create policy member_select_contractors on public.contractors for select
  using (public.app_is_org_member(organization_id));
create policy manager_manage_contractors on public.contractors for all
  using (public.app_has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]))
  with check (public.app_has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]));

create policy member_select_obligations on public.obligations for select
  using (public.app_is_org_member(organization_id));
create policy manager_manage_obligations on public.obligations for all
  using (public.app_has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]))
  with check (public.app_has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]));

create policy member_select_documents on public.documents for select
  using (public.app_is_org_member(organization_id));
create policy manager_manage_documents on public.documents for all
  using (public.app_has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]))
  with check (public.app_has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]));

create policy member_select_tender_packs on public.tender_packs for select
  using (public.app_is_org_member(organization_id));
create policy manager_manage_tender_packs on public.tender_packs for all
  using (public.app_has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]))
  with check (public.app_has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]));

create policy member_select_tender_pack_items on public.tender_pack_items for select
  using (exists (
    select 1 from public.tender_packs p
    where p.id = tender_pack_id and public.app_is_org_member(p.organization_id)
  ));
create policy manager_manage_tender_pack_items on public.tender_pack_items for all
  using (exists (
    select 1 from public.tender_packs p
    where p.id = tender_pack_id and public.app_has_org_role(p.organization_id, array['owner','admin','compliance_manager']::public.member_role[])
  ))
  with check (exists (
    select 1 from public.tender_packs p
    where p.id = tender_pack_id and public.app_has_org_role(p.organization_id, array['owner','admin','compliance_manager']::public.member_role[])
  ));

create policy member_select_audit_events on public.audit_events for select
  using (public.app_is_org_member(organization_id));
create policy member_select_reminder_deliveries on public.reminder_deliveries for select
  using (public.app_is_org_member(organization_id));

-- These helper functions are executable by database roles so RLS can call
-- them. They expose only membership booleans and still require a transaction-
-- scoped identity. Restrict database network access and runtime credentials.
-- TODO before deployment: grant table/function privileges to a dedicated
-- Neon runtime role (not the migration owner), enable FORCE ROW LEVEL SECURITY
-- where appropriate, and verify all policies with that role. Do not deploy
-- with the owner credential.
