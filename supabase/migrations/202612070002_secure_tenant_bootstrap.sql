-- Secure tenant bootstrap: callers cannot self-assign membership to an existing tenant.
drop policy if exists "authenticated users create organizations" on public.organizations;

create or replace function public.create_organization(org_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_org_id uuid;
  caller_id uuid := auth.uid();
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;
  if org_name is null or char_length(trim(org_name)) < 2 or char_length(trim(org_name)) > 160 then
    raise exception 'Organization name must be between 2 and 160 characters';
  end if;

  insert into public.organizations (name) values (trim(org_name))
  returning id into new_org_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_org_id, caller_id, 'owner');

  insert into public.audit_events (organization_id, actor_id, action, entity_type, entity_id)
  values (new_org_id, caller_id, 'organization.created', 'organization', new_org_id::text);

  return new_org_id;
end;
$$;

revoke all on function public.create_organization(text) from public;
grant execute on function public.create_organization(text) to authenticated;
