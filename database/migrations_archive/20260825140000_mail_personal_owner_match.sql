-- Persönliche Postfächer ohne Verbinder: Owner per Login-E-Mail oder eindeutigem Namen.

BEGIN;

WITH candidates AS (
  SELECT
    p.tenant_id,
    p.id AS user_id,
    lower(trim(p.email)) AS email_key,
    lower(regexp_replace(trim(coalesce(p.display_name, '')), '\s+', ' ', 'g')) AS name_key
  FROM public.profiles p
  WHERE p.is_active IS NOT FALSE
    AND p.id IS NOT NULL
  UNION
  SELECT
    e.tenant_id,
    e.user_id AS user_id,
    lower(trim(e.work_email)) AS email_key,
    lower(regexp_replace(trim(concat_ws(' ', e.first_name, e.last_name)), '\s+', ' ', 'g')) AS name_key
  FROM public.hr_core_employees e
  WHERE e.user_id IS NOT NULL
    AND coalesce(e.is_active, true) IS NOT FALSE
  UNION
  SELECT
    e.tenant_id,
    e.user_id AS user_id,
    lower(trim(e.email)) AS email_key,
    lower(regexp_replace(trim(concat_ws(' ', e.first_name, e.last_name)), '\s+', ' ', 'g')) AS name_key
  FROM public.hr_core_employees e
  WHERE e.user_id IS NOT NULL
    AND coalesce(e.is_active, true) IS NOT FALSE
),
account_keys AS (
  SELECT
    a.id,
    a.tenant_id,
    lower(trim(a.email_address)) AS email_key,
    lower(regexp_replace(trim(coalesce(a.display_name, '')), '\s+', ' ', 'g')) AS name_key,
    lower(regexp_replace(split_part(trim(a.email_address), '@', 1), '[._-]+', ' ', 'g')) AS local_name_key
  FROM mail.email_accounts a
  WHERE a.created_by IS NULL
    AND a.kind = 'personal'
),
email_hits AS (
  SELECT k.id AS account_id, c.user_id
  FROM account_keys k
  JOIN candidates c
    ON c.tenant_id = k.tenant_id
   AND c.email_key IS NOT NULL AND c.email_key <> ''
   AND c.email_key = k.email_key
),
name_hits AS (
  SELECT k.id AS account_id, c.user_id
  FROM account_keys k
  JOIN candidates c
    ON c.tenant_id = k.tenant_id
   AND c.name_key IS NOT NULL AND c.name_key <> ''
   AND (
     (k.name_key <> '' AND c.name_key = k.name_key)
     OR (k.local_name_key <> '' AND c.name_key = k.local_name_key)
   )
),
unique_email AS (
  SELECT account_id, (array_agg(DISTINCT user_id))[1] AS user_id
  FROM email_hits
  GROUP BY account_id
  HAVING count(DISTINCT user_id) = 1
),
unique_name AS (
  SELECT n.account_id, (array_agg(DISTINCT n.user_id))[1] AS user_id
  FROM name_hits n
  WHERE NOT EXISTS (SELECT 1 FROM unique_email e WHERE e.account_id = n.account_id)
  GROUP BY n.account_id
  HAVING count(DISTINCT n.user_id) = 1
),
matched AS (
  SELECT account_id, user_id FROM unique_email
  UNION ALL
  SELECT account_id, user_id FROM unique_name
)
UPDATE mail.email_accounts a
SET created_by = m.user_id
FROM matched m
WHERE a.id = m.account_id
  AND a.created_by IS NULL;

INSERT INTO mail.email_account_members (tenant_id, account_id, user_id, role)
SELECT a.tenant_id, a.id, a.created_by, 'owner'
  FROM mail.email_accounts a
 WHERE a.kind = 'personal'
   AND a.created_by IS NOT NULL
   AND NOT EXISTS (
     SELECT 1 FROM mail.email_account_members m
      WHERE m.account_id = a.id AND m.user_id = a.created_by
   );

COMMIT;
