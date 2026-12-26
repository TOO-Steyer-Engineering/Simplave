-- PostgREST/API: inventory schema must be usable by anon/authenticated/service_role (like finance).

GRANT USAGE ON SCHEMA inventory TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA inventory TO authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA inventory TO anon;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA inventory TO authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA inventory
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA inventory
  GRANT SELECT ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA inventory
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated, service_role;
