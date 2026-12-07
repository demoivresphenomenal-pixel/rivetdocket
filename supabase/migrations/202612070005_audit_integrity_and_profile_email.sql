-- Prevent members from forging delivery recipients through profile edits.
drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles
 for update to authenticated
 using (id = (select auth.uid()))
 with check (
   id = (select auth.uid())
   and email is not distinct from ((select auth.jwt()) ->> 'email')
 );

-- Audit rows are written by database triggers, not arbitrary client inserts.
drop policy if exists "members append audit events" on public.audit_events;

create or replace function public.write_audit_event()
returns trigger
language plpgsql
security definer
set search_path = ''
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
    org_id := (row_data ->> 'organization_id')::uuid;
    row_id := row_data ->> 'id';
    action_name := tg_table_name || '.deleted';
  else
    row_data := to_jsonb(new);
    org_id := (row_data ->> 'organization_id')::uuid;
    row_id := row_data ->> 'id';
    action_name := tg_table_name || case when tg_op = 'INSERT' then '.created' else '.updated' end;
  end if;

  if tg_table_name = 'tender_pack_items' then
    row_id := row_data ->> 'tender_pack_id';
    select p.organization_id into org_id
      from public.tender_packs p
      where p.id = (row_data ->> 'tender_pack_id')::uuid;
  end if;

  summary := coalesce(row_data ->> 'name', row_data ->> 'title', row_data ->> 'original_filename', '');
  insert into public.audit_events (organization_id, actor_id, action, entity_type, entity_id, metadata)
  values (org_id, auth.uid(), action_name, entity_name, row_id, jsonb_build_object('summary', summary));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists audit_obligations on public.obligations;
create trigger audit_obligations after insert or update or delete on public.obligations
 for each row execute function public.write_audit_event();
drop trigger if exists audit_documents on public.documents;
create trigger audit_documents after insert or update or delete on public.documents
 for each row execute function public.write_audit_event();
drop trigger if exists audit_tender_packs on public.tender_packs;
create trigger audit_tender_packs after insert or update or delete on public.tender_packs
 for each row execute function public.write_audit_event();
drop trigger if exists audit_tender_pack_items on public.tender_pack_items;
create trigger audit_tender_pack_items after insert or update or delete on public.tender_pack_items
 for each row execute function public.write_audit_event();
