-- RivetDocket foundation schema
-- All tenant-owned rows are scoped through organization_members.
create extension if not exists pgcrypto;

create type public.member_role as enum ('owner', 'admin', 'compliance_manager', 'viewer');
create type public.obligation_status as enum ('active', 'pending', 'expired', 'waived');
create type public.obligation_kind as enum ('statutory_deadline', 'document_expiry', 'tender_requirement', 'internal_control');
create type public.tender_status as enum ('draft', 'assembling', 'ready', 'submitted', 'archived');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 160),
  registration_number text,
  country_code char(2) not null default 'KE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.member_role not null default 'viewer',
  joined_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table public.contractors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  legal_name text not null,
  registration_number text,
  contact_email text,
  contact_phone text,
  created_by uuid references auth.users(id),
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
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_date is not null or expiry_date is not null or kind = 'internal_control')
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  obligation_id uuid references public.obligations(id) on delete set null,
  contractor_id uuid references public.contractors(id) on delete set null,
  storage_path text not null,
  original_filename text not null,
  mime_type text not null,
  byte_size bigint not null check (byte_size > 0 and byte_size <= 20971520),
  sha256 text,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique (organization_id, storage_path)
);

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
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index obligations_org_due_idx on public.obligations (organization_id, due_date);
create index obligations_org_expiry_idx on public.obligations (organization_id, expiry_date);
create index documents_org_obligation_idx on public.documents (organization_id, obligation_id);
create index tender_packs_org_deadline_idx on public.tender_packs (organization_id, submission_deadline);
create index audit_events_org_created_idx on public.audit_events (organization_id, created_at desc);

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_org_role(target_org uuid, allowed public.member_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = (select auth.uid())
      and m.role = any(allowed)
  );
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger organizations_touch before update on public.organizations for each row execute function public.touch_updated_at();
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger contractors_touch before update on public.contractors for each row execute function public.touch_updated_at();
create trigger obligations_touch before update on public.obligations for each row execute function public.touch_updated_at();
create trigger tender_packs_touch before update on public.tender_packs for each row execute function public.touch_updated_at();

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.contractors enable row level security;
alter table public.obligations enable row level security;
alter table public.documents enable row level security;
alter table public.tender_packs enable row level security;
alter table public.tender_pack_items enable row level security;
alter table public.audit_events enable row level security;

create policy "members read organizations" on public.organizations for select to authenticated using (public.is_org_member(id));
create policy "authenticated users create organizations" on public.organizations for insert to authenticated with check (true);
create policy "admins update organizations" on public.organizations for update to authenticated using (public.has_org_role(id, array['owner','admin']::public.member_role[])) with check (public.has_org_role(id, array['owner','admin']::public.member_role[]));

create policy "users read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "users update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "users insert own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));

create policy "members read memberships" on public.organization_members for select to authenticated using (public.is_org_member(organization_id));
create policy "owners manage memberships" on public.organization_members for all to authenticated using (public.has_org_role(organization_id, array['owner']::public.member_role[])) with check (public.has_org_role(organization_id, array['owner']::public.member_role[]));

create policy "members read contractors" on public.contractors for select to authenticated using (public.is_org_member(organization_id));
create policy "managers manage contractors" on public.contractors for all to authenticated using (public.has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[])) with check (public.has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]));

create policy "members read obligations" on public.obligations for select to authenticated using (public.is_org_member(organization_id));
create policy "managers manage obligations" on public.obligations for all to authenticated using (public.has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[])) with check (public.has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]));

create policy "members read documents" on public.documents for select to authenticated using (public.is_org_member(organization_id));
create policy "managers manage documents" on public.documents for all to authenticated using (public.has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[])) with check (public.has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]));

create policy "members read tender packs" on public.tender_packs for select to authenticated using (public.is_org_member(organization_id));
create policy "managers manage tender packs" on public.tender_packs for all to authenticated using (public.has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[])) with check (public.has_org_role(organization_id, array['owner','admin','compliance_manager']::public.member_role[]));

create policy "members read tender items" on public.tender_pack_items for select to authenticated using (
  exists (select 1 from public.tender_packs p where p.id = tender_pack_id and public.is_org_member(p.organization_id))
);
create policy "managers manage tender items" on public.tender_pack_items for all to authenticated using (
  exists (select 1 from public.tender_packs p where p.id = tender_pack_id and public.has_org_role(p.organization_id, array['owner','admin','compliance_manager']::public.member_role[]))
) with check (
  exists (select 1 from public.tender_packs p where p.id = tender_pack_id and public.has_org_role(p.organization_id, array['owner','admin','compliance_manager']::public.member_role[]))
);

create policy "members read audit events" on public.audit_events for select to authenticated using (public.is_org_member(organization_id));
create policy "members append audit events" on public.audit_events for insert to authenticated with check (public.is_org_member(organization_id) and actor_id = (select auth.uid()));

-- Private document bucket. Object paths must begin with the tenant UUID.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('rivetdocket-private', 'rivetdocket-private', false, 20971520,
  array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "tenant members read private documents" on storage.objects
for select to authenticated using (
  bucket_id = 'rivetdocket-private'
  and public.is_org_member(((storage.foldername(name))[1])::uuid)
);
create policy "tenant managers upload private documents" on storage.objects
for insert to authenticated with check (
  bucket_id = 'rivetdocket-private'
  and public.has_org_role(((storage.foldername(name))[1])::uuid, array['owner','admin','compliance_manager']::public.member_role[])
);
create policy "tenant managers delete private documents" on storage.objects
for delete to authenticated using (
  bucket_id = 'rivetdocket-private'
  and public.has_org_role(((storage.foldername(name))[1])::uuid, array['owner','admin','compliance_manager']::public.member_role[])
);
