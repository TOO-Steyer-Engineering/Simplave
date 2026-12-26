-- OAuth-App-Credentials am Konto, damit mail-worker Access-Tokens
-- ohne Next.js-Roundtrip erneuern kann (Graph ~1h Lebensdauer).

ALTER TABLE mail.email_accounts
  ADD COLUMN IF NOT EXISTS oauth_client_id text NULL,
  ADD COLUMN IF NOT EXISTS oauth_client_secret_encrypted text NULL,
  ADD COLUMN IF NOT EXISTS oauth_tenant text NULL;

COMMENT ON COLUMN mail.email_accounts.oauth_client_id IS
  'OAuth Application (client) ID — fuer refresh_token Grant';
COMMENT ON COLUMN mail.email_accounts.oauth_client_secret_encrypted IS
  'OAuth Client-Secret (AES-256-GCM, gleiches Schema wie oauth_token_encrypted)';
COMMENT ON COLUMN mail.email_accounts.oauth_tenant IS
  'Microsoft: common | organizations | Tenant-GUID; Google: null';
