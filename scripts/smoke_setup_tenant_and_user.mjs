#!/usr/bin/env node
/**
 * Smoke Setup: Provisions (or reuses) a dedicated smoke tenant and admin user.
 * Outputs SMOKE_TENANT_ID and SMOKE_REQUESTED_BY_USER_ID for GitHub secrets.
 * Never logs SUPABASE_SERVICE_ROLE_KEY.
 */

import { config } from "dotenv";
config();
config({ path: ".env.local" });
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.DATA_API_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.DATA_API_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const SMOKE_ADMIN_EMAIL = process.env.SMOKE_ADMIN_EMAIL;
const SMOKE_ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD;
const SMOKE_TENANT_NAME = process.env.SMOKE_TENANT_NAME || "Smoke Test Tenant";
const SMOKE_ADMIN_DISPLAY_NAME = process.env.SMOKE_ADMIN_DISPLAY_NAME || "Smoke Admin";
const SMOKE_DRY_RUN = process.env.SMOKE_DRY_RUN === "1";
/** When "1", also provisions documents smoke tenant flags + three login users (manage / read / none). */
const SMOKE_ENABLE_DOCUMENTS_ACTORS = process.env.SMOKE_ENABLE_DOCUMENTS_ACTORS === "1";

const SMOKE_DOCS_MANAGE_EMAIL =
  process.env.SMOKE_DOCS_MANAGE_EMAIL || "smoke-docs-manage@local.smoke.invalid";
const SMOKE_DOCS_READ_EMAIL = process.env.SMOKE_DOCS_READ_EMAIL || "smoke-docs-read@local.smoke.invalid";
const SMOKE_DOCS_NONE_EMAIL = process.env.SMOKE_DOCS_NONE_EMAIL || "smoke-docs-none@local.smoke.invalid";
const SMOKE_DOCUMENTS_ACTORS_PASSWORD = process.env.SMOKE_DOCUMENTS_ACTORS_PASSWORD;

function requireEnv(name, value) {
  if (!value) {
    console.error(`Missing required env: ${name}`);
    process.exit(1);
  }
}

if (!SMOKE_DRY_RUN) {
  requireEnv("SUPABASE_URL", SUPABASE_URL);
  requireEnv("SUPABASE_SERVICE_ROLE_KEY", SUPABASE_SERVICE_ROLE_KEY);
  requireEnv("SMOKE_ADMIN_EMAIL", SMOKE_ADMIN_EMAIL);
  requireEnv("SMOKE_ADMIN_PASSWORD", SMOKE_ADMIN_PASSWORD);
  if (SMOKE_ENABLE_DOCUMENTS_ACTORS) {
    requireEnv("SMOKE_DOCUMENTS_ACTORS_PASSWORD", SMOKE_DOCUMENTS_ACTORS_PASSWORD);
  }
}

const admin = SMOKE_DRY_RUN ? null : createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const ADMIN_ROLE_NAMES = ["IT/Admin", "admin"];
const CORE_MODULES = ["core_hr", "core_finance"];
const CORE_MODULES_OPTIONAL = ["core_projects"];
const REQUIRED_PERMISSIONS = [
  "settings.manage",
  "roles.manage",
  "users.manage",
  "custom_fields.manage",
  "audit.read",
  "hr.read",
  "hr.write",
  "hr.manage",
  "finance.read",
  "finance.write",
  "finance.manage",
  "projects.read",
  "projects.write",
  "projects.manage",
  "documents.platform.read",
  "documents.platform.manage",
];

async function ensureAuthUser() {
  const { data, error } = await admin.auth.admin.createUser({
    email: SMOKE_ADMIN_EMAIL,
    password: SMOKE_ADMIN_PASSWORD,
    email_confirm: true,
  });
  if (!error) return data.user.id;
  const msg = (error.message || "").toLowerCase();
  if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
    const { data: list } = await admin.auth.admin.listUsers({ perPage: 500 });
    const user = list?.users?.find((u) => (u.email || "").toLowerCase() === SMOKE_ADMIN_EMAIL.toLowerCase());
    if (user) return user.id;
  }
  throw error;
}

async function getOrCreateTenant() {
  const { data: existing } = await admin.from("tenants").select("id").eq("name", SMOKE_TENANT_NAME).maybeSingle();
  if (existing) return existing.id;
  const { data: inserted, error } = await admin
    .from("tenants")
    .insert({ name: SMOKE_TENANT_NAME })
    .select("id")
    .single();
  if (error) throw error;
  return inserted.id;
}

async function ensureTenantSettings(tenantId) {
  const { data: existing } = await admin.from("tenant_settings").select("tenant_id").eq("tenant_id", tenantId).maybeSingle();
  if (existing) return;
  const { error } = await admin.from("tenant_settings").insert({
    tenant_id: tenantId,
    legal_name: SMOKE_TENANT_NAME,
    default_locale: "de",
  });
  if (error) throw error;
}

async function ensureEntitlements(tenantId) {
  const modules = [...CORE_MODULES, ...CORE_MODULES_OPTIONAL];
  const { data } = await admin.from("entitlements").select("module_key").eq("tenant_id", tenantId);
  const existing = new Set((data || []).map((r) => r.module_key));
  for (const key of modules) {
    if (existing.has(key)) continue;
    const { error } = await admin.from("entitlements").insert({ tenant_id: tenantId, module_key: key, is_enabled: true });
    if (error && !String(error.message || "").toLowerCase().includes("duplicate")) {
      // core_projects or table may not exist
    }
  }
}

async function ensureRoles(tenantId) {
  const roleNames = ["IT/Admin", "HR", "Finance", "Employee", "office"];
  for (const name of roleNames) {
    const { data: existing } = await admin.from("roles").select("id").eq("tenant_id", tenantId).eq("name", name).maybeSingle();
    if (!existing) {
      await admin.from("roles").insert({ tenant_id: tenantId, name, is_system: true });
    }
  }
}

async function ensurePermissions() {
  const perms = [
    ["settings.manage", "Manage tenant settings"],
    ["roles.manage", "Manage roles and permissions"],
    ["users.manage", "Manage users/profiles"],
    ["custom_fields.manage", "Manage custom fields"],
    ["audit.read", "Read audit log"],
    ["hr.manage", "Full HR access"],
    ["hr.read", "Read HR"],
    ["hr.write", "Write HR"],
    ["finance.manage", "Full Finance access"],
    ["finance.read", "Read finance"],
    ["finance.write", "Write finance"],
    ["projects.manage", "Full Projects access"],
    ["projects.read", "Read projects"],
    ["projects.write", "Write projects"],
    ["documents.platform.read", "Read global platform documents"],
    ["documents.platform.manage", "Manage global platform documents"],
  ];
  for (const [key, desc] of perms) {
    const { error } = await admin.from("permissions").upsert({ key, description: desc }, { onConflict: "key", ignoreDuplicates: true });
    if (error && !String(error.message || "").toLowerCase().includes("duplicate")) {
      // permission may already exist from migrations
    }
  }
}

async function ensureRolePermissions(tenantId) {
  const { data: adminRoles } = await admin
    .from("roles")
    .select("id")
    .eq("tenant_id", tenantId)
    .in("name", ADMIN_ROLE_NAMES)
    .limit(1);
  const roleId = adminRoles?.[0]?.id;
  if (!roleId) return;

  const { data: perms } = await admin.from("permissions").select("id, key").in("key", REQUIRED_PERMISSIONS);
  if (!perms?.length) return;

  for (const p of perms) {
    await admin.from("role_permissions").upsert(
      { role_id: roleId, permission_id: p.id },
      { onConflict: "role_id,permission_id", ignoreDuplicates: true }
    );
  }

  const { data: hrRole } = await admin.from("roles").select("id").eq("tenant_id", tenantId).eq("name", "HR").maybeSingle();
  if (hrRole) {
    const hrPerms = ["hr.read", "hr.write", "hr.manage", "audit.read", "documents.platform.read"];
    const { data: hp } = await admin.from("permissions").select("id, key").in("key", hrPerms);
    for (const p of hp || []) {
      await admin.from("role_permissions").upsert(
        { role_id: hrRole.id, permission_id: p.id },
        { onConflict: "role_id,permission_id", ignoreDuplicates: true }
      );
    }
  }

  const { data: finRole } = await admin.from("roles").select("id").eq("tenant_id", tenantId).eq("name", "Finance").maybeSingle();
  if (finRole) {
    const finPerms = ["finance.read", "finance.write", "finance.manage", "audit.read"];
    const { data: fp } = await admin.from("permissions").select("id, key").in("key", finPerms);
    for (const p of fp || []) {
      await admin.from("role_permissions").upsert(
        { role_id: finRole.id, permission_id: p.id },
        { onConflict: "role_id,permission_id", ignoreDuplicates: true }
      );
    }
  }
}

async function ensureProfile(tenantId, userId, displayName = SMOKE_ADMIN_DISPLAY_NAME) {
  await admin
    .from("profiles")
    .upsert(
      {
        id: userId,
        tenant_id: tenantId,
        display_name: displayName,
        is_active: true,
      },
      { onConflict: "id", ignoreDuplicates: false }
    );
}

async function ensureUserRole(tenantId, userId) {
  const { data: adminRoles } = await admin
    .from("roles")
    .select("id")
    .eq("tenant_id", tenantId)
    .in("name", ADMIN_ROLE_NAMES)
    .limit(1);
  const roleId = adminRoles?.[0]?.id;
  if (!roleId) return;
  await admin.from("user_roles").upsert(
    { tenant_id: tenantId, user_id: userId, role_id: roleId },
    { onConflict: "user_id,role_id", ignoreDuplicates: true }
  );
}

async function ensureAuthUserByEmail(email, password) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (!error) return data.user.id;
  const msg = (error.message || "").toLowerCase();
  if (msg.includes("already") || msg.includes("exists") || msg.includes("registered")) {
    const { data: list } = await admin.auth.admin.listUsers({ perPage: 500 });
    const user = list?.users?.find((u) => (u.email || "").toLowerCase() === email.toLowerCase());
    if (user) return user.id;
  }
  throw error;
}

/** Enables documents module + hub sidebar for browser smoke (tenant_settings). */
async function mergeTenantDocumentsSmokeFlags(tenantId) {
  const { data, error } = await admin
    .from("tenant_settings")
    .update({
      documents_module_enabled: true,
      documents_hub_sidebar_enabled: true,
      documents_ingress_manual_upload_enabled: true,
    })
    .eq("tenant_id", tenantId)
    .select("tenant_id")
    .maybeSingle();
  if (error) throw error;
  if (!data?.tenant_id) {
    throw new Error(
      `Smoke setup: no tenant_settings row for tenant ${tenantId}; ensure ensureTenantSettings() ran successfully.`
    );
  }
}

/**
 * Assigns a single tenant role by exact name. Used for documents smoke users (HR, Employee).
 * Fails clearly if the role row is missing (ensureRoles must have run).
 */
async function ensureUserRoleByExactName(tenantId, userId, roleName) {
  const { data: role, error } = await admin
    .from("roles")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("name", roleName)
    .maybeSingle();
  if (error) throw error;
  if (!role?.id) {
    throw new Error(
      `Smoke setup: role "${roleName}" not found for tenant ${tenantId}. Ensure ensureRoles() created system roles.`
    );
  }
  await admin.from("user_roles").upsert(
    { tenant_id: tenantId, user_id: userId, role_id: role.id },
    { onConflict: "user_id,role_id", ignoreDuplicates: true }
  );
}

/**
 * Creates or reuses three synthetic auth users for local documents browser smoke:
 * manage → IT/Admin (documents.platform.read + manage via REQUIRED_PERMISSIONS on admin role),
 * read → HR (read only via HR role_permissions),
 * none → Employee (no documents permissions in default RBAC).
 */
async function setupDocumentsSmokeActors(tenantId) {
  const pw = SMOKE_DOCUMENTS_ACTORS_PASSWORD;
  const manageId = await ensureAuthUserByEmail(SMOKE_DOCS_MANAGE_EMAIL, pw);
  const readId = await ensureAuthUserByEmail(SMOKE_DOCS_READ_EMAIL, pw);
  const noneId = await ensureAuthUserByEmail(SMOKE_DOCS_NONE_EMAIL, pw);

  await ensureProfile(tenantId, manageId, "Smoke Docs Manage");
  await ensureProfile(tenantId, readId, "Smoke Docs Read");
  await ensureProfile(tenantId, noneId, "Smoke Docs None");

  await ensureUserRole(tenantId, manageId);
  await ensureUserRoleByExactName(tenantId, readId, "HR");
  await ensureUserRoleByExactName(tenantId, noneId, "Employee");

  return { manageId, readId, noneId };
}

async function main() {
  if (SMOKE_DRY_RUN) {
    console.log("DRY RUN: would provision tenant and user");
    console.log("Required env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SMOKE_ADMIN_EMAIL, SMOKE_ADMIN_PASSWORD");
    if (SMOKE_ENABLE_DOCUMENTS_ACTORS) {
      console.log(
        "DRY RUN: SMOKE_ENABLE_DOCUMENTS_ACTORS=1 would also set documents tenant_settings flags and create three smoke login users (manage/read/none)."
      );
      console.log("Additional required env: SMOKE_DOCUMENTS_ACTORS_PASSWORD");
      console.log(
        "Optional email overrides: SMOKE_DOCS_MANAGE_EMAIL, SMOKE_DOCS_READ_EMAIL, SMOKE_DOCS_NONE_EMAIL"
      );
    }
    process.exit(0);
  }

  const userId = await ensureAuthUser();
  const tenantId = await getOrCreateTenant();
  await ensureTenantSettings(tenantId);
  await ensureEntitlements(tenantId);
  await ensurePermissions();
  await ensureRoles(tenantId);
  await ensureRolePermissions(tenantId);
  await ensureProfile(tenantId, userId);
  await ensureUserRole(tenantId, userId);

  /** @type {Record<string, unknown>} */
  const out = {
    SMOKE_TENANT_ID: tenantId,
    SMOKE_REQUESTED_BY_USER_ID: userId,
    SMOKE_ADMIN_EMAIL: SMOKE_ADMIN_EMAIL,
  };

  if (SMOKE_ENABLE_DOCUMENTS_ACTORS) {
    await mergeTenantDocumentsSmokeFlags(tenantId);
    const actors = await setupDocumentsSmokeActors(tenantId);
    out.SMOKE_DOCUMENTS_TENANT_FLAGS = {
      documents_module_enabled: true,
      documents_hub_sidebar_enabled: true,
      documents_ingress_manual_upload_enabled: true,
    };
    out.SMOKE_DOCS_MANAGE_USER_ID = actors.manageId;
    out.SMOKE_DOCS_READ_USER_ID = actors.readId;
    out.SMOKE_DOCS_NONE_USER_ID = actors.noneId;
    out.SMOKE_DOCS_MANAGE_EMAIL = SMOKE_DOCS_MANAGE_EMAIL;
    out.SMOKE_DOCS_READ_EMAIL = SMOKE_DOCS_READ_EMAIL;
    out.SMOKE_DOCS_NONE_EMAIL = SMOKE_DOCS_NONE_EMAIL;
    out.SMOKE_DOCS_ROLE_ASSIGNMENT = {
      manage: "IT/Admin",
      read: "HR (documents.platform.read only)",
      none: "Employee (no documents.platform.*)",
    };
    console.error(
      "[smoke-setup] Documents actors: log in locally with the three emails above; password from SMOKE_DOCUMENTS_ACTORS_PASSWORD (not printed)."
    );
  }

  console.log(JSON.stringify(out));
}

main().catch((e) => {
  console.error(e?.message ?? e);
  process.exit(1);
});
