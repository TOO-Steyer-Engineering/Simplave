#!/usr/bin/env node
/**
 * C-02: RBAC Regression Smoke
 * Modes: SMOKE_MODE=http (cookie-based) or integration (default)
 * HTTP: GET dashboard routes with read/write/manage cookies; verify 200 vs 302/403.
 * Integration: Verify permissions + role_permissions structure; RLS needs HTTP mode for full validation.
 */

import "dotenv/config";
import { request } from "undici";
import { createClient } from "@supabase/supabase-js";

const MODE = (process.env.SMOKE_MODE || "integration").toLowerCase();
const isHttp = MODE === "http";

const results = [];

function pass(name, msg) {
  results.push({ name, ok: true, msg });
  console.log(`  [PASS] ${name}: ${msg}`);
}

function fail(name, msg) {
  results.push({ name, ok: false, msg });
  console.log(`  [FAIL] ${name}: ${msg}`);
}

async function runHttpMode() {
  const baseUrl = (process.env.SMOKE_BASE_URL || "").replace(/\/$/, "");
  const cookieRead = process.env.SMOKE_COOKIE_READ || "";
  const cookieWrite = process.env.SMOKE_COOKIE_WRITE || cookieRead;
  const cookieManage = process.env.SMOKE_COOKIE_MANAGE || cookieWrite;
  const cookieNone = process.env.SMOKE_COOKIE_NONE || "";

  if (!baseUrl) {
    fail("http:env", "SMOKE_BASE_URL required for HTTP mode");
    return false;
  }

  async function fetchStatus(url, cookie) {
    const headers = cookie ? { Cookie: cookie } : {};
    const res = await request(`${baseUrl}${url}`, {
      method: "GET",
      headers,
      redirect: "manual",
    });
    return res.statusCode;
  }

  if (cookieNone) {
    const s = await fetchStatus("/dashboard/projects/list", cookieNone);
    if (s === 302 || s === 401) pass("http:no-cookie-projects", `302/401 for missing cookie`);
    else fail("http:no-cookie-projects", `Expected 302/401, got ${s}`);
  }

  for (const [label, cookie] of [
    ["read", cookieRead],
    ["write", cookieWrite],
    ["manage", cookieManage],
  ]) {
    if (!cookie && label !== "read") continue;
    if (!cookie) {
      fail(`http:${label}`, "SMOKE_COOKIE_READ required");
      continue;
    }

    const sList = await fetchStatus("/dashboard/projects/list", cookie);
    if (sList === 200) pass(`http:${label}:projects-list`, "200");
    else fail(`http:${label}:projects-list`, `Got ${sList}`);

    const sInv = await fetchStatus("/dashboard/finance/invoices", cookie);
    if (sInv === 200) pass(`http:${label}:finance-invoices`, "200");
    else fail(`http:${label}:finance-invoices`, `Got ${sInv}`);

    const sEmp = await fetchStatus("/dashboard/hr/employees", cookie);
    if (sEmp === 200) pass(`http:${label}:hr-employees`, "200");
    else fail(`http:${label}:hr-employees`, `Got ${sEmp}`);

    const sExport = await fetchStatus("/dashboard/projects/export.csv", cookie);
    if (sExport === 200) pass(`http:${label}:projects-export`, "200");
    else if (sExport === 403) fail(`http:${label}:projects-export`, "403 (insufficient permission)");
    else fail(`http:${label}:projects-export`, `Got ${sExport}`);
  }

  return !results.some((r) => !r.ok);
}

async function runIntegrationMode() {
  const url = process.env.DATA_API_URL ?? process.env.SUPABASE_URL;
  const key = process.env.DATA_API_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    fail("integration:env", "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required");
    console.log("\nIntegration mode: RLS cannot be fully validated without user JWT.");
    console.log("Use HTTP mode (SMOKE_MODE=http) with SMOKE_COOKIE_READ/WRITE/MANAGE for full validation.");
    return false;
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });

  const requiredKeys = [
    "projects.read",
    "projects.write",
    "projects.manage",
    "finance.read",
    "finance.write",
    "finance.manage",
    "hr.read",
    "hr.write",
    "hr.manage",
  ];

  const { data: perms, error: permsErr } = await supabase
    .from("permissions")
    .select("key")
    .in("key", requiredKeys);

  if (permsErr) {
    fail("integration:permissions", permsErr.message);
    return false;
  }

  const found = new Set((perms || []).map((p) => p.key));
  for (const k of requiredKeys) {
    if (found.has(k)) pass(`integration:perm:${k}`, "exists");
    else fail(`integration:perm:${k}`, "missing");
  }

  const { data: roles } = await supabase.from("roles").select("id, name");
  const roleNames = (roles || []).map((r) => (r.name || "").toLowerCase());
  const adminLike = roleNames.filter((n) => n.includes("admin") || n === "gf" || n === "office");
  const hrLike = roleNames.filter((n) => n.includes("hr"));
  const financeLike = roleNames.filter((n) => n.includes("finance"));

  if (adminLike.length) pass("integration:roles:admin", `Found: ${adminLike.join(", ")}`);
  else fail("integration:roles:admin", "No admin/gf/office role found");

  if (hrLike.length) pass("integration:roles:hr", `Found: ${hrLike.join(", ")}`);
  else fail("integration:roles:hr", "No HR role found (best-effort)");

  if (financeLike.length) pass("integration:roles:finance", `Found: ${financeLike.join(", ")}`);
  else fail("integration:roles:finance", "No Finance role found (best-effort)");

  const { data: rp, error: rpErr } = await supabase
    .from("role_permissions")
    .select("role_id, permission_id")
    .limit(500);

  if (rpErr) {
    fail("integration:role_permissions", rpErr.message);
  } else if (rp && rp.length > 0) {
    pass("integration:role_permissions", `${rp.length} role-permission assignments`);
  } else {
    fail("integration:role_permissions", "Empty role_permissions");
  }

  console.log("\nIntegration mode: RLS cannot be fully validated without user JWT.");
  console.log("Use HTTP mode (SMOKE_MODE=http) with SMOKE_COOKIE_READ/WRITE/MANAGE for full validation.");

  return !results.some((r) => !r.ok);
}

async function main() {
  console.log(`\nSmoke RBAC Regression (mode: ${MODE})\n`);

  let ok = false;
  if (isHttp) {
    ok = await runHttpMode();
  } else {
    ok = await runIntegrationMode();
  }

  const failed = results.filter((r) => !r.ok);
  const passed = results.filter((r) => r.ok);
  console.log(`\n--- Summary: ${passed.length} passed, ${failed.length} failed ---`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
