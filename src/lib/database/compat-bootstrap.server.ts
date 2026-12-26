import { readFile } from "node:fs/promises";
import path from "node:path";
import { Client, type ClientConfig } from "pg";

export type CompatBootstrapResult = {
  alreadyBootstrapped: boolean;
  applied: boolean;
  notes: string[];
};

let cachedSql: string | null = null;

async function loadBootstrapSql(): Promise<string> {
  if (cachedSql !== null) return cachedSql;
  // Die Datei liegt neben dieser Quelle in src/lib/database/. Der frühere Pfad
  // zeigte auf src/lib/supabase/ und schlug deshalb fehl — allerdings nur auf
  // einer noch nicht vorbereiteten Datenbank, weil ensureDatabaseCompat vorher
  // per isAlreadyBootstrapped() abkürzt. Das traf genau den Fall "frischer
  // Server" und blieb in jeder bestehenden Umgebung unsichtbar.
  const filePath = path.join(process.cwd(), "src", "lib", "database", "compat-bootstrap.sql");
  cachedSql = await readFile(filePath, "utf8");
  return cachedSql;
}

async function buildClientConfig(databaseUrl: string, allowSelfSignedTls = false): Promise<ClientConfig> {
  const config: ClientConfig = { connectionString: databaseUrl };
  const url = new URL(databaseUrl);
  const sslMode = url.searchParams.get("sslmode");
  if (sslMode === "require" || sslMode === "verify-ca" || sslMode === "verify-full") {
    config.ssl = { rejectUnauthorized: !allowSelfSignedTls };
  }
  return config;
}

async function isAlreadyBootstrapped(client: Client): Promise<boolean> {
  const result = await client.query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'auth' AND p.proname = 'uid'
     ) AS exists`,
  );
  return result.rows[0]?.exists === true;
}

/**
 * Aeltere supabase/postgres-Images liefern ein `storage.buckets`-Schema ohne
 * die in den EasyERP-Migrationen benoetigten Spalten (public, file_size_limit,
 * allowed_mime_types, avif_autodetection, owner_id). Aus Pragmatismus rüsten
 * wir die fehlenden Spalten idempotent nach – egal ob das Schema von uns
 * (Legacy-Postgres-Pfad) oder vom Image (Self-Hosted-Supabase) kommt.
 */
async function alignStorageBucketColumns(client: Client): Promise<void> {
  const hasBucketsTable = await client.query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'storage' AND table_name = 'buckets'
     ) AS exists`,
  );
  if (hasBucketsTable.rows[0]?.exists !== true) return;

  await client.query(`
    ALTER TABLE storage.buckets
      ADD COLUMN IF NOT EXISTS public boolean DEFAULT false,
      ADD COLUMN IF NOT EXISTS avif_autodetection boolean DEFAULT false,
      ADD COLUMN IF NOT EXISTS file_size_limit bigint,
      ADD COLUMN IF NOT EXISTS allowed_mime_types text[],
      ADD COLUMN IF NOT EXISTS owner_id text;
  `);

  const hasObjectsTable = await client.query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'storage' AND table_name = 'objects'
     ) AS exists`,
  );
  if (hasObjectsTable.rows[0]?.exists === true) {
    await client.query(`
      ALTER TABLE storage.objects
        ADD COLUMN IF NOT EXISTS version text,
        ADD COLUMN IF NOT EXISTS owner_id text,
        ADD COLUMN IF NOT EXISTS user_metadata jsonb;
    `);
  }
}

/**
 * Idempotente Nachrüstungen für Spalten/Objekte, die neuere App-Versionen
 * erwarten, bevor `installDatabaseSchema` erneut läuft (z. B. nach Pull).
 */
async function alignEasyErpIncrementalSchema(client: Client): Promise<string[]> {
  const notes: string[] = [];

  const hasCompanyBranding = await client.query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'core' AND table_name = 'company_branding'
     ) AS exists`,
  );
  if (hasCompanyBranding.rows[0]?.exists === true) {
    await client.query(`
      ALTER TABLE core.company_branding
        ADD COLUMN IF NOT EXISTS favicon_file_id uuid REFERENCES core.files(id) ON DELETE SET NULL;
      CREATE INDEX IF NOT EXISTS idx_company_branding_favicon_file
        ON core.company_branding(favicon_file_id);
    `);
    notes.push("core.company_branding.favicon_file_id");
  }

  const hasProfiles = await client.query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = 'profiles'
     ) AS exists`,
  );
  if (hasProfiles.rows[0]?.exists === true) {
    await client.query(`
      ALTER TABLE public.profiles
        ADD COLUMN IF NOT EXISTS avatar_url text;
    `);
    notes.push("public.profiles.avatar_url");
  }

  const hasStorageBuckets = await client.query<{ exists: boolean }>(
    `SELECT EXISTS(
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'storage' AND table_name = 'buckets'
     ) AS exists`,
  );
  if (hasStorageBuckets.rows[0]?.exists === true) {
    await client.query(`
      INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      VALUES (
        'user-avatars',
        'user-avatars',
        true,
        2097152,
        ARRAY['image/jpeg', 'image/png', 'image/webp']
      )
      ON CONFLICT (id) DO NOTHING;
    `);
    notes.push("storage.buckets user-avatars");
  }

  return notes;
}

/**
 * Provisions the minimum Supabase compatibility surface (auth + storage schemas,
 * roles, and the `auth.uid()`/`auth.role()`/`auth.email()`/`auth.jwt()` helpers)
 * that the EasyERP migrations rely on.
 *
 * - Safe to run multiple times — every statement is idempotent.
 * - Skips entirely when a real Supabase auth schema (with `auth.uid()`) is
 *   already present, so calling this against Supabase Cloud is a no-op.
 */
export async function ensureDatabaseCompat(
  databaseUrl: string,
  options: { allowSelfSignedTls?: boolean } = {},
): Promise<CompatBootstrapResult> {
  const config = await buildClientConfig(databaseUrl, options.allowSelfSignedTls ?? false);
  const client = new Client(config);
  await client.connect();

  try {
    if (await isAlreadyBootstrapped(client)) {
      // supabase/postgres bzw. Supabase-Cloud: kompletter compat-Bootstrap ist
      // redundant. Wir gleichen aber `storage.buckets`/`storage.objects` auf
      // das Schema an, das EasyERP-Migrationen erwarten.
      await alignStorageBucketColumns(client);
      const incremental = await alignEasyErpIncrementalSchema(client);
      return {
        alreadyBootstrapped: true,
        applied: false,
        notes: [
          "auth.uid() already exists — Supabase-compatible environment.",
          "storage.buckets/objects columns aligned to EasyERP migrations expectations.",
          ...(incremental.length > 0
            ? [`incremental schema patches: ${incremental.join(", ")}`]
            : []),
        ],
      };
    }

    const sql = await loadBootstrapSql();

    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    }

    // Auch fuer den Legacy-Postgres-Pfad: stelle sicher, dass alle Spalten
    // angelegt sind, falls die bootstrap.sql aelter als die Migrationen ist.
    await alignStorageBucketColumns(client);
    const incremental = await alignEasyErpIncrementalSchema(client);

    return {
      alreadyBootstrapped: false,
      applied: true,
      notes: [
        "auth + storage schemas, roles (anon/authenticated/service_role) and helper functions provisioned.",
        "storage.buckets/objects columns aligned to EasyERP migrations expectations.",
        ...(incremental.length > 0
          ? [`incremental schema patches: ${incremental.join(", ")}`]
          : []),
      ],
    };
  } finally {
    await client.end().catch(() => undefined);
  }
}
