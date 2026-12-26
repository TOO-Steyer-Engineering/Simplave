-- ============================================================
-- COMPREHENSIVE DEV SEED (runs after all migrations on db reset)
-- Creates: License Keys, Auth User, Tenant, Roles, Profile,
--          Employee (hr_core_employees), and role assignments.
-- Fully idempotent.
-- ============================================================

-- -------------------------------------------------------------------
-- 1) License Keys
-- -------------------------------------------------------------------
DELETE FROM public.license_keys;

INSERT INTO public.license_keys (license_key, is_used, used_by, used_tenant_id, used_at)
VALUES
  ('DEV-EASY-ERP-001', false, null, null, null),
  ('DEV-EASY-ERP-002', false, null, null, null),
  ('DEV-EASY-ERP-003', false, null, null, null),
  ('DEV-EASY-ERP-004', false, null, null, null),
  ('DEV-EASY-ERP-005', false, null, null, null);

-- -------------------------------------------------------------------
-- 2) Auth User (create DEV user in auth.users if not exists)
-- -------------------------------------------------------------------
DO $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower('erika.musterfrau@example.com')
  LIMIT 1;

  IF v_user_id IS NULL THEN
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      created_at,
      updated_at,
      confirmation_token,
      recovery_token,
      email_change,
      email_change_token_new,
      email_change_token_current,
      email_change_confirm_status,
      phone_change,
      phone_change_token,
      reauthentication_token,
      is_sso_user,
      is_anonymous,
      raw_app_meta_data,
      raw_user_meta_data
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      gen_random_uuid(),
      'authenticated',
      'authenticated',
      'erika.musterfrau@example.com',
      crypt('ChangeMe-Dev-123!', gen_salt('bf')),
      now(),
      now(),
      now(),
      '',   -- confirmation_token
      '',   -- recovery_token
      '',   -- email_change
      '',   -- email_change_token_new
      '',   -- email_change_token_current
      0,    -- email_change_confirm_status
      '',   -- phone_change
      '',   -- phone_change_token
      '',   -- reauthentication_token
      false, -- is_sso_user
      false, -- is_anonymous
      '{"provider":"email","providers":["email"]}',
      '{}'
    )
    RETURNING id INTO v_user_id;

    -- Also create an identity entry (required for Supabase Auth sign-in)
    INSERT INTO auth.identities (
      id,
      user_id,
      provider_id,
      provider,
      identity_data,
      last_sign_in_at,
      created_at,
      updated_at
    ) VALUES (
      gen_random_uuid(),
      v_user_id,
      'erika.musterfrau@example.com',
      'email',
      jsonb_build_object('sub', v_user_id::text, 'email', 'erika.musterfrau@example.com'),
      now(),
      now(),
      now()
    );

    RAISE NOTICE 'Created auth user: erika.musterfrau@example.com (id=%)', v_user_id;
  ELSE
    RAISE NOTICE 'Auth user already exists: erika.musterfrau@example.com (id=%)', v_user_id;
  END IF;
END $$;

-- -------------------------------------------------------------------
-- 3) Tenant (ensure at least one DEV tenant exists)
-- -------------------------------------------------------------------
DO $$
DECLARE
  v_tenant_id uuid;
  has_name boolean;
BEGIN
  SELECT id INTO v_tenant_id
  FROM public.tenants
  ORDER BY created_at ASC NULLS LAST
  LIMIT 1;

  IF v_tenant_id IS NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'tenants' AND column_name = 'name'
    ) INTO has_name;

    IF has_name THEN
      INSERT INTO public.tenants (name) VALUES ('Beispiel GmbH')
      RETURNING id INTO v_tenant_id;
    ELSE
      INSERT INTO public.tenants DEFAULT VALUES
      RETURNING id INTO v_tenant_id;
    END IF;

    RAISE NOTICE 'Created tenant: %', v_tenant_id;
  ELSE
    RAISE NOTICE 'Tenant already exists: %', v_tenant_id;
  END IF;
END $$;

-- -------------------------------------------------------------------
-- 4) Entitlements (Projects+ für Dev – entfernen zum Testen ohne Lizenz)
-- -------------------------------------------------------------------
INSERT INTO public.entitlements (tenant_id, module_key, is_enabled, valid_from)
SELECT t.id, 'projects_plus', true, now()
FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM public.entitlements e
  WHERE e.tenant_id = t.id AND e.module_key = 'projects_plus'
)
LIMIT 1
ON CONFLICT (tenant_id, module_key) DO UPDATE SET is_enabled = true, valid_from = now();

-- -------------------------------------------------------------------
-- 5) Tenant Settings (ensure row exists)
-- -------------------------------------------------------------------
INSERT INTO public.tenant_settings (tenant_id)
SELECT t.id FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM public.tenant_settings ts WHERE ts.tenant_id = t.id
)
LIMIT 1
ON CONFLICT DO NOTHING;

-- -------------------------------------------------------------------
-- 6) Roles (admin, hr, employee, office, project_lead, site_manager, finance, gf)
-- -------------------------------------------------------------------
DO $$
DECLARE
  v_tenant_id uuid;
BEGIN
  SELECT id INTO v_tenant_id
  FROM public.tenants ORDER BY created_at ASC LIMIT 1;

  IF v_tenant_id IS NULL THEN RETURN; END IF;

  INSERT INTO public.roles (tenant_id, name, is_system)
  SELECT v_tenant_id, r.name, true
  FROM (VALUES
    ('admin'), ('hr'), ('employee'), ('office'),
    ('project_lead'), ('site_manager'), ('finance'), ('gf'),
    ('it_admin'), ('support_agent_internal')
  ) AS r(name)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.roles rr
    WHERE rr.tenant_id = v_tenant_id AND rr.name = r.name
  );
END $$;

-- -------------------------------------------------------------------
-- 7) Profile + Admin Role Assignment
-- -------------------------------------------------------------------
DO $$
DECLARE
  v_user_id uuid;
  v_tenant_id uuid;
  v_role_id uuid;
  v_profiles_has_tenant boolean;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users WHERE lower(email) = lower('erika.musterfrau@example.com') LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE NOTICE 'No auth user found, skipping profile + role assignment';
    RETURN;
  END IF;

  SELECT id INTO v_tenant_id
  FROM public.tenants ORDER BY created_at ASC LIMIT 1;

  IF v_tenant_id IS NULL THEN
    RAISE NOTICE 'No tenant found, skipping profile + role assignment';
    RETURN;
  END IF;

  -- Check if profiles has tenant_id column
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'tenant_id'
  ) INTO v_profiles_has_tenant;

  -- Upsert profile
  IF v_profiles_has_tenant THEN
    INSERT INTO public.profiles (id, email, tenant_id)
    VALUES (v_user_id, 'erika.musterfrau@example.com', v_tenant_id)
    ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, tenant_id = EXCLUDED.tenant_id;
  ELSE
    INSERT INTO public.profiles (id, email)
    VALUES (v_user_id, 'erika.musterfrau@example.com')
    ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email;
  END IF;

  -- Assign admin role
  SELECT id INTO v_role_id
  FROM public.roles
  WHERE tenant_id = v_tenant_id AND name = 'admin'
  LIMIT 1;

  IF v_role_id IS NOT NULL THEN
    INSERT INTO public.user_roles (tenant_id, user_id, role_id)
    SELECT v_tenant_id, v_user_id, v_role_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.tenant_id = v_tenant_id AND ur.user_id = v_user_id AND ur.role_id = v_role_id
    );
  END IF;

  -- Also assign hr role
  SELECT id INTO v_role_id
  FROM public.roles
  WHERE tenant_id = v_tenant_id AND name = 'hr'
  LIMIT 1;

  IF v_role_id IS NOT NULL THEN
    INSERT INTO public.user_roles (tenant_id, user_id, role_id)
    SELECT v_tenant_id, v_user_id, v_role_id
    WHERE NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.tenant_id = v_tenant_id AND ur.user_id = v_user_id AND ur.role_id = v_role_id
    );
  END IF;

  RAISE NOTICE 'Profile + roles assigned for user %', v_user_id;
END $$;

-- -------------------------------------------------------------------
-- 8) Employee (hr_core_employees) with email for auto-login
--    Note: The profile INSERT trigger may have already created an
--    employee via bootstrap_seed_planning_and_employee_for_profile.
--    We check by user_id first, then by employee_number, and upsert.
-- -------------------------------------------------------------------
DO $$
DECLARE
  v_tenant_id uuid;
  v_user_id uuid;
  v_emp_id uuid;
BEGIN
  SELECT id INTO v_tenant_id
  FROM public.tenants ORDER BY created_at ASC LIMIT 1;

  IF v_tenant_id IS NULL THEN
    RAISE NOTICE 'No tenant, skipping employee seed';
    RETURN;
  END IF;

  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower('erika.musterfrau@example.com')
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE NOTICE 'No auth user, skipping employee seed';
    RETURN;
  END IF;

  -- Check if employee already exists (by user_id OR employee_number)
  SELECT id INTO v_emp_id
  FROM public.hr_core_employees
  WHERE tenant_id = v_tenant_id
    AND (user_id = v_user_id OR employee_number = 'DEV-001')
  LIMIT 1;

  IF v_emp_id IS NOT NULL THEN
    -- Update existing employee (created by trigger or previous seed)
    UPDATE public.hr_core_employees
    SET user_id = v_user_id,
        employee_number = COALESCE(employee_number, 'DEV-001'),
        code = COALESCE(code, 'DEV-001'),
        email = 'erika.musterfrau@example.com',
        first_name = 'Erika',
        last_name = 'Münch',
        is_active = true,
        has_login = true
    WHERE id = v_emp_id;

    RAISE NOTICE 'Updated employee DEV-001 (id=%, email=erika.musterfrau@example.com)', v_emp_id;
  ELSE
    INSERT INTO public.hr_core_employees (
      tenant_id, employee_number, code, first_name, last_name,
      email, is_active, user_id, has_login
    ) VALUES (
      v_tenant_id, 'DEV-001', 'DEV-001', 'Erika', 'Musterfrau',
      'erika.musterfrau@example.com', true, v_user_id, true
    )
    RETURNING id INTO v_emp_id;

    RAISE NOTICE 'Created employee DEV-001 (id=%, email=erika.musterfrau@example.com)', v_emp_id;
  END IF;
END $$;

-- -------------------------------------------------------------------
-- 9) Projects Seed (projects-seed-v1): 10 projects, 3 customers, 3 owners
--    Deterministic: PRJ-001..PRJ-010, Kunde A/B/C, DEV-001/002/003 as project_lead
-- -------------------------------------------------------------------
DO $$
DECLARE
  v_tenant_id uuid;
  v_emp_ids uuid[] := ARRAY[]::uuid[];
  v_emp_id uuid;
  v_proj_id uuid;
  v_codes text[] := ARRAY['PRJ-001','PRJ-002','PRJ-003','PRJ-004','PRJ-005','PRJ-006','PRJ-007','PRJ-008','PRJ-009','PRJ-010'];
  v_names text[] := ARRAY['Projekt Alpha','Projekt Beta','Projekt Gamma','Projekt Delta','Projekt Epsilon','Projekt Zeta','Projekt Eta','Projekt Theta','Projekt Iota','Projekt Kappa'];
  v_customers text[] := ARRAY['Kunde A','Kunde B','Kunde C'];
  v_statuses text[] := ARRAY['ACTIVE','ACTIVE','ACTIVE','COMPLETED','ACTIVE','ON_HOLD','ACTIVE','COMPLETED','ACTIVE','ACTIVE'];
  v_start_dates date[] := ARRAY['2025-01-01','2025-02-01','2025-01-15','2024-06-01','2025-03-01','2024-09-01','2025-04-01','2024-03-01','2025-05-01','2025-06-01'];
  v_end_dates date[] := ARRAY['2025-12-31','2025-11-30','2025-10-15','2025-01-31','2025-12-15',NULL,'2025-09-30','2024-12-31','2025-11-30','2025-12-31'];
  i int;
BEGIN
  SELECT id INTO v_tenant_id FROM public.tenants ORDER BY created_at ASC LIMIT 1;
  IF v_tenant_id IS NULL THEN
    RAISE NOTICE 'No tenant, skipping projects seed';
    RETURN;
  END IF;

  -- Ensure 3 employees exist (DEV-001, DEV-002, DEV-003)
  FOR i IN 1..3 LOOP
    SELECT id INTO v_emp_id
    FROM public.hr_core_employees
    WHERE tenant_id = v_tenant_id AND employee_number = 'DEV-' || lpad(i::text, 3, '0')
    LIMIT 1;
    IF v_emp_id IS NULL THEN
      INSERT INTO public.hr_core_employees (tenant_id, employee_number, code, first_name, last_name, email, is_active, has_login)
      VALUES (v_tenant_id, 'DEV-' || lpad(i::text, 3, '0'), 'DEV-' || lpad(i::text, 3, '0'),
              CASE i WHEN 1 THEN 'Erika' WHEN 2 THEN 'Max' ELSE 'Anna' END,
              CASE i WHEN 1 THEN 'Münch' WHEN 2 THEN 'Mustermann' ELSE 'Schmidt' END,
              'dev-' || i || '@example.com', true, false)
      RETURNING id INTO v_emp_id;
    END IF;
    v_emp_ids := array_append(v_emp_ids, v_emp_id);
  END LOOP;

  -- Insert 10 projects (idempotent via ON CONFLICT)
  FOR i IN 1..10 LOOP
    INSERT INTO public.projects (tenant_id, code, name, status, customer_name, start_date, end_date, is_active)
    VALUES (
      v_tenant_id,
      v_codes[i],
      v_names[i],
      v_statuses[i],
      v_customers[1 + ((i - 1) % 3)],
      v_start_dates[i]::date,
      CASE WHEN v_end_dates[i] IS NULL THEN NULL ELSE v_end_dates[i]::date END,
      true
    )
    ON CONFLICT (tenant_id, code) DO UPDATE SET
      name = EXCLUDED.name,
      status = EXCLUDED.status,
      customer_name = EXCLUDED.customer_name,
      start_date = EXCLUDED.start_date,
      end_date = EXCLUDED.end_date
    RETURNING id INTO v_proj_id;

    -- Add project_lead (owner) - round-robin over 3 employees
    INSERT INTO public.project_members (tenant_id, project_id, employee_id, member_role, created_at, updated_at)
    VALUES (v_tenant_id, v_proj_id, v_emp_ids[1 + ((i - 1) % 3)], 'project_lead', now(), now())
    ON CONFLICT (tenant_id, project_id, employee_id) DO UPDATE SET member_role = 'project_lead';
  END LOOP;

  RAISE NOTICE 'Projects seed (projects-seed-v1): 10 projects created/updated';
END $$;