#!/usr/bin/env node
/**
 * Smoke Cleanup: Deletes the smoke tenant by id (FK cascades).
 * Safe by default: dry-run unless SMOKE_CONFIRM=DELETE.
 * Does NOT delete the auth user; prints guidance only.
 */

import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.DATA_API_URL ?? process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY =
  process.env.DATA_API_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const SMOKE_TENANT_ID = process.env.SMOKE_TENANT_ID;
const SMOKE_CONFIRM = process.env.SMOKE_CONFIRM;

function requireEnv(name, value) {
  if (!value) {
    console.error(`Missing required env: ${name}`);
    process.exit(1);
  }
}

requireEnv("SUPABASE_URL", SUPABASE_URL);
requireEnv("SUPABASE_SERVICE_ROLE_KEY", SUPABASE_SERVICE_ROLE_KEY);
requireEnv("SMOKE_TENANT_ID", SMOKE_TENANT_ID);

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const isDryRun = SMOKE_CONFIRM !== "DELETE";

  if (isDryRun) {
    console.log("DRY RUN: Set SMOKE_CONFIRM=DELETE to actually delete the tenant.");
    const { data } = await admin.from("tenants").select("id, name").eq("id", SMOKE_TENANT_ID).maybeSingle();
    if (data) {
      console.log(`Would delete tenant: ${data.name} (${data.id})`);
    } else {
      console.log(`Tenant ${SMOKE_TENANT_ID} not found.`);
    }
    console.log("\nAuth user is NOT deleted. To remove the smoke admin user, delete manually in Supabase Dashboard → Authentication → Users.");
    process.exit(0);
  }

  const { data, error } = await admin.from("tenants").delete().eq("id", SMOKE_TENANT_ID).select("id");

  if (error) {
    console.error(error.message);
    process.exit(1);
  }

  if (!data?.length) {
    console.log(`Tenant ${SMOKE_TENANT_ID} not found (already deleted?).`);
  } else {
    console.log(`Deleted tenant ${SMOKE_TENANT_ID}.`);
  }
  console.log("\nAuth user is NOT deleted. To remove the smoke admin user, delete manually in Supabase Dashboard → Authentication → Users.");
}

main().catch((e) => {
  console.error(e?.message ?? e);
  process.exit(1);
});
