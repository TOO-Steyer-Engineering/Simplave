-- P2-02: RPC plus_issue_license_keys(addon_id, count) - plus_admin only, stores hash+masked only
-- License format: EERP-{ADDON}-{TENANTHASH}-{RAND}-{CHK}
-- ADDON codes: HRPLUS, FINPLUS, PRJPLUS, EMAILPLUS, TMPLPLUS, SELFHOST

CREATE OR REPLACE FUNCTION public.plus_addon_code(p_addon_id text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_addon_id
    WHEN 'hr_plus' THEN 'HRPLUS'
    WHEN 'finance_plus' THEN 'FINPLUS'
    WHEN 'projects_plus' THEN 'PRJPLUS'
    WHEN 'email_plus' THEN 'EMAILPLUS'
    WHEN 'templates_plus' THEN 'TMPLPLUS'
    WHEN 'self_hosted_enterprise' THEN 'SELFHOST'
    ELSE upper(replace(p_addon_id, '_', ''))
  END;
$$;

-- Base32 charset for RAND and CHK (no ambiguous chars: 0/O, 1/I/L)
CREATE OR REPLACE FUNCTION public.plus_random_base32(p_len int DEFAULT 6)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  charset text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  result text := '';
  i int;
BEGIN
  FOR i IN 1..p_len LOOP
    result := result || substr(charset, 1 + floor(random() * length(charset))::int, 1);
  END LOOP;
  RETURN result;
END;
$$;

-- Simple checksum: sum of char codes mod 32 mapped to base32 (2 chars)
CREATE OR REPLACE FUNCTION public.plus_checksum(p_input text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  charset text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  csum int := 0;
  i int;
  c1 int;
  c2 int;
BEGIN
  FOR i IN 1..length(p_input) LOOP
    csum := csum + ascii(substr(p_input, i, 1));
  END LOOP;
  c1 := (abs(csum) % 32) + 1;
  c2 := (abs(csum * 7) % 32) + 1;
  RETURN substr(charset, c1, 1) || substr(charset, c2, 1);
END;
$$;

-- Tenant hash: first 6 chars of sha256(tenant_id::text)
CREATE OR REPLACE FUNCTION public.plus_tenant_hash(p_tenant_id uuid)
RETURNS text
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN upper(substring(encode(sha256(p_tenant_id::text::bytea), 'hex') from 1 for 6));
END;
$$;

CREATE OR REPLACE FUNCTION public.plus_issue_license_keys(p_addon_id text, p_count int)
RETURNS TABLE(license_key_plain text, key_masked text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id uuid;
  v_addon_code text;
  v_tenant_hash text;
  v_rand text;
  v_chk text;
  v_plain text;
  v_hash text;
  v_masked text;
  i int;
BEGIN
  v_tenant_id := public.current_tenant_id();
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'No tenant context';
  END IF;
  IF NOT public.has_plus_admin() THEN
    RAISE EXCEPTION 'Plus admin required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.plus_addons WHERE addon_id = p_addon_id) THEN
    RAISE EXCEPTION 'Unknown addon: %', p_addon_id;
  END IF;
  IF p_count < 1 OR p_count > 100 THEN
    RAISE EXCEPTION 'Count must be 1-100';
  END IF;

  v_addon_code := public.plus_addon_code(p_addon_id);
  v_tenant_hash := public.plus_tenant_hash(v_tenant_id);

  FOR i IN 1..p_count LOOP
    v_rand := public.plus_random_base32(6);
    v_plain := 'EERP-' || v_addon_code || '-' || v_tenant_hash || '-' || v_rand;
    v_chk := public.plus_checksum(v_plain);
    v_plain := v_plain || '-' || v_chk;
    v_hash := encode(sha256(v_plain::bytea), 'hex');
    v_masked := 'EERP-****-' || v_tenant_hash || '-****-' || v_chk;

    INSERT INTO public.plus_license_keys (tenant_id, addon_id, key_hash, key_masked, status)
    VALUES (v_tenant_id, p_addon_id, v_hash, v_masked, 'available')
    ON CONFLICT (tenant_id, addon_id, key_hash) DO NOTHING;

    license_key_plain := v_plain;
    key_masked := v_masked;
    RETURN NEXT;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.plus_issue_license_keys(text, int) TO authenticated;
