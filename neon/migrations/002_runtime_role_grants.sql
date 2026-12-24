-- RivetDocket runtime grants and function execution boundary.
-- Prerequisite: neon/roles/001_create_runtime_role.sql has been run.
-- Run as the migration/database owner after 001_initial_schema.sql.
-- This file grants no schema ownership and does not grant BYPASSRLS.

REVOKE ALL ON FUNCTION public.app_current_user_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.app_is_org_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.app_has_org_role(uuid, public.member_role[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_organization(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_tender_pack_items(uuid, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.write_audit_event() FROM PUBLIC;

-- RLS policies call these identity and membership helpers.
GRANT EXECUTE ON FUNCTION public.app_current_user_id() TO rivetdocket_app;
GRANT EXECUTE ON FUNCTION public.app_is_org_member(uuid) TO rivetdocket_app;
GRANT EXECUTE ON FUNCTION public.app_has_org_role(uuid, public.member_role[]) TO rivetdocket_app;

-- Controlled security-definer entry points for atomic workflows.
GRANT EXECUTE ON FUNCTION public.create_organization(text, text) TO rivetdocket_app;
GRANT EXECUTE ON FUNCTION public.replace_tender_pack_items(uuid, uuid[]) TO rivetdocket_app;

-- Profiles: a user can manage only their own row through the profile RLS policies.
GRANT SELECT, INSERT, UPDATE ON public.profiles TO rivetdocket_app;

-- Organization creation is only through create_organization().
GRANT SELECT, UPDATE ON public.organizations TO rivetdocket_app;

-- Membership changes are constrained by owner_manage_memberships RLS policy.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.organization_members TO rivetdocket_app;

-- Tenant-owned operational records; RLS policies enforce membership and role.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contractors TO rivetdocket_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.obligations TO rivetdocket_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO rivetdocket_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tender_packs TO rivetdocket_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tender_pack_items TO rivetdocket_app;

-- Audit events and reminder delivery records are read-only to the application.
-- Trigger functions and privileged workers own the write paths.
GRANT SELECT ON public.audit_events TO rivetdocket_app;
GRANT SELECT ON public.reminder_deliveries TO rivetdocket_app;

-- Intentionally do not grant TRUNCATE, REFERENCES, TRIGGER, schema CREATE,
-- table ownership, sequence ownership, or BYPASSRLS.
