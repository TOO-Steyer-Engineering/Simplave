/**
 * Legt das Penpot-Profil an, bevor Penpot die Person sieht.
 * Sonst zeigt Penpot das Formular „Konto erstellen“, obwohl Name und E-Mail
 * schon aus Simplave kommen.
 */
import { Pool, type PoolClient } from "pg";

const TEAM_FEATURES = [
  "fdata/shape-data-type",
  "fdata/path-data",
  "styles/v2",
  "layout/grid",
  "components/v2",
  "plugins/runtime",
  "design-tokens/v1",
  "tokens/numeric-input",
  "variants/v1",
  "fdata/objects-map",
  "render-wasm/v1",
];

const PROFILE_PROPS = {
  "~:viewed-tutorial?": false,
  "~:viewed-walkthrough?": false,
  "~:nudge": { "~:big": 10, "~:small": 1 },
  "~:v2-info-shown": true,
  "~:release-notes-viewed": "2.18.0",
};

type Queryable = Pick<PoolClient, "query">;

const pools = new Map<string, Pool>();

export function designbookPenpotPool(databaseUrl: string): Pool {
  const existing = pools.get(databaseUrl);
  if (existing) return existing;
  const pool = new Pool({ connectionString: databaseUrl, max: 2 });
  pools.set(databaseUrl, pool);
  return pool;
}

export function normalizeDesignbookName(name: string): string {
  return name.replace(/\s+/gu, " ").trim().slice(0, 200);
}

export type DesignbookTheme = "light" | "dark";

/** Simplave-Hellmodus, ausser das Cookie sagt dark. Penpot ohne Wert zeigt Dunkel. */
export function designbookThemeFromCookie(cookieHeader: string | null): DesignbookTheme {
  const match = cookieHeader?.match(/(?:^|;\s*)easyerp\.theme=(light|dark)(?=;|$)/);
  return match?.[1] === "dark" ? "dark" : "light";
}

export async function ensureDesignbookPenpotProfile(
  db: Queryable,
  identity: { email: string; name: string; theme: DesignbookTheme },
): Promise<"created" | "updated"> {
  const email = identity.email.trim().toLowerCase();
  const name = normalizeDesignbookName(identity.name);
  const theme = identity.theme === "dark" ? "dark" : "light";
  if (!email.includes("@") || name.length === 0) {
    throw new Error("Designbook-Profil braucht E-Mail und Namen");
  }

  const existing = await db.query<{ id: string }>(
    "select id from profile where email = $1 and deleted_at is null",
    [email],
  );
  const row = existing.rows[0];
  if (row) {
    await db.query(
      "update profile set fullname = $2, theme = $3, is_active = true, modified_at = clock_timestamp() where id = $1",
      [row.id, name, theme],
    );
    return "updated";
  }

  await db.query("begin");
  try {
    const team = await db.query<{ id: string }>(
      `insert into team (name, is_default, features)
       values ('Default', true, $1::text[])
       returning id`,
      [TEAM_FEATURES],
    );
    const teamId = team.rows[0]?.id;
    if (!teamId) throw new Error("Penpot-Team fehlt");
    const project = await db.query<{ id: string }>(
      `insert into project (team_id, name, is_default)
       values ($1, 'Drafts', true)
       returning id`,
      [teamId],
    );
    const projectId = project.rows[0]?.id;
    if (!projectId) throw new Error("Penpot-Projekt fehlt");
    const profile = await db.query<{ id: string }>(
      `insert into profile (
         fullname, email, password, auth_backend, is_active, theme, props, default_team_id, default_project_id
       ) values ($1, $2, '!', 'oidc', true, $3, $4::jsonb, $5, $6)
       returning id`,
      [name, email, theme, JSON.stringify(PROFILE_PROPS), teamId, projectId],
    );
    const profileId = profile.rows[0]?.id;
    if (!profileId) throw new Error("Penpot-Profil fehlt");
    await db.query(
      `insert into team_profile_rel (team_id, profile_id, is_admin, is_owner, can_edit)
       values ($1, $2, true, true, true)`,
      [teamId, profileId],
    );
    await db.query(
      `insert into project_profile_rel (project_id, profile_id, is_admin, is_owner, can_edit)
       values ($1, $2, true, true, true)`,
      [projectId, profileId],
    );
    await db.query("commit");
    return "created";
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}
