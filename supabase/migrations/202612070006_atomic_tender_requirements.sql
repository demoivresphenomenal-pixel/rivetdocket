create or replace function public.replace_tender_pack_items(
  p_tender_pack_id uuid,
  p_obligation_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  org_id uuid;
  caller_id uuid := auth.uid();
  requested_count integer := coalesce(array_length(p_obligation_ids, 1), 0);
  valid_count integer;
begin
  if caller_id is null then raise exception 'Authentication required'; end if;

  select p.organization_id into org_id
  from public.tender_packs p
  where p.id = p_tender_pack_id;

  if org_id is null then raise exception 'Tender pack not found'; end if;
  if not public.has_org_role(org_id, array['owner','admin','compliance_manager']::public.member_role[]) then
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

  insert into public.tender_pack_items (tender_pack_id, obligation_id, position, required)
  select p_tender_pack_id, selected.id, selected.ordinality::integer - 1, true
  from unnest(coalesce(p_obligation_ids, array[]::uuid[])) with ordinality as selected(id, ordinality);
end;
$$;

revoke all on function public.replace_tender_pack_items(uuid, uuid[]) from public;
grant execute on function public.replace_tender_pack_items(uuid, uuid[]) to authenticated;
