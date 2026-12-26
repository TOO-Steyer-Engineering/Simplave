"use server";

import {
  getRuntimeDatabaseProvider,
  getRuntimeMonitoringConfig,
  updateRuntimeMonitoringConfig,
} from "@/lib/database/runtime.server";
import { generateDiagToken } from "@/lib/monitoring/diag-token";
import { runMailSmokeTest, type SmokeResult } from "@/lib/monitoring/mail-smoke.server";
import { Routes } from "@/lib/routes";
import { canSeeDataHostingNav, getMainAccessContext } from "@/lib/server/main-access";
import { requireRequestAccessContext } from "@/lib/server/request-context";

export type MonitoringAccount = { id: string; email: string; provider: string };

export type MonitoringState = {
  accounts: MonitoringAccount[];
  smokeAccountId: string | null;
  lastSmoke: { at: string; ok: boolean; status: string; error: string | null; ms: number } | null;
  diagTokenCreatedAt: string | null;
};

/** Dieselbe Berechtigung wie die Statusseite (Daten & Hosting). */
async function requireDataHostingAccess() {
  const ctx = await requireRequestAccessContext(Routes.auth.login);
  const [access, provider] = await Promise.all([
    getMainAccessContext(ctx.supabase, ctx.roles),
    getRuntimeDatabaseProvider(),
  ]);
  if (!canSeeDataHostingNav(access, ctx.roles, provider)) throw new Error("forbidden");
  return ctx;
}

export async function loadMonitoringStateAction(): Promise<MonitoringState> {
  const ctx = await requireDataHostingAccess();
  const [monitoring, accountsRes] = await Promise.all([
    getRuntimeMonitoringConfig(),
    ctx.supabase.schema("mail").from("email_accounts").select("id, email_address, provider").order("email_address"),
  ]);
  const accounts = ((accountsRes.data ?? []) as { id: string; email_address: string; provider: string }[]).map((a) => ({
    id: a.id,
    email: a.email_address,
    provider: a.provider,
  }));
  return {
    accounts,
    smokeAccountId: monitoring.smokeAccountId ?? null,
    lastSmoke: monitoring.lastSmoke ?? null,
    diagTokenCreatedAt: monitoring.diagTokenHash ? (monitoring.diagTokenCreatedAt ?? null) : null,
  };
}

export async function setSmokeAccountAction(accountId: string | null): Promise<{ ok: boolean }> {
  const ctx = await requireDataHostingAccess();
  if (accountId) {
    const { data } = await ctx.supabase.schema("mail").from("email_accounts").select("id, tenant_id").eq("id", accountId).maybeSingle();
    if (!data) return { ok: false };
    await updateRuntimeMonitoringConfig({ smokeAccountId: accountId, smokeTenantId: (data as { tenant_id: string }).tenant_id });
  } else {
    await updateRuntimeMonitoringConfig({ smokeAccountId: null, smokeTenantId: null });
  }
  return { ok: true };
}

export async function runSmokeTestAction(): Promise<SmokeResult> {
  await requireDataHostingAccess();
  return runMailSmokeTest({ label: "von Hand" });
}

/** Neues Diagnose-Token; der Klartext wird nur dieses eine Mal zurückgegeben. */
export async function createDiagTokenAction(): Promise<{ token: string; createdAt: string }> {
  await requireDataHostingAccess();
  const { token, hash } = generateDiagToken();
  const createdAt = new Date().toISOString();
  await updateRuntimeMonitoringConfig({ diagTokenHash: hash, diagTokenCreatedAt: createdAt });
  return { token, createdAt };
}

export async function revokeDiagTokenAction(): Promise<{ ok: boolean }> {
  await requireDataHostingAccess();
  await updateRuntimeMonitoringConfig({ diagTokenHash: null, diagTokenCreatedAt: null });
  return { ok: true };
}
