-- -------------------------------------------------------------------
-- Departments (Phase 2: Org Structure) - SAFE CREATE (no assumptions)
-- -------------------------------------------------------------------

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid()
);

-- Don't create indexes / constraints here, because table may have been created earlier
-- with different columns. The patch migration will bring it to the correct schema.
