-- RivetDocket application runtime role
-- Run once against the isolated Neon development database as the database owner.
-- Set the role password in the Neon Console or a secure secret manager.
-- Never place the password in this file, Git, or application source.

CREATE ROLE rivetdocket_app
  LOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION
  NOBYPASSRLS;

-- The application role must never own the schema or protected tables.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO rivetdocket_app;
