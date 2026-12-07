create type public.reminder_status as enum ('sent','failed','skipped');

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
create index reminder_deliveries_org_created_idx on public.reminder_deliveries (organization_id, created_at desc);
alter table public.reminder_deliveries enable row level security;
create policy "members read reminder history" on public.reminder_deliveries
 for select to authenticated using (public.is_org_member(organization_id));
-- Only the service role writes delivery records from the scheduled job.
