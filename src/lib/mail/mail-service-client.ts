import "server-only";

import { getRuntimeMailServiceConfig } from "@/lib/database/runtime.server";

/**
 * Typed Client fuer die interne Mail-Service-API (nur serverseitig).
 * Der Service laeuft loopback-only; Auth via Bearer mailServiceToken.
 */

export class MailServiceUnavailableError extends Error {}

type MailServiceEndpoint = {
  baseUrl: string;
  token: string;
};

async function resolveEndpoint(): Promise<MailServiceEndpoint> {
  const config = await getRuntimeMailServiceConfig();
  if (!config?.enabled || !config.serviceToken || !config.port) {
    throw new MailServiceUnavailableError("Mail service is not configured/running.");
  }
  return {
    baseUrl: `http://127.0.0.1:${config.port}`,
    token: config.serviceToken,
  };
}

async function callMailService<T>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const endpoint = await resolveEndpoint();
  const response = await fetch(`${endpoint.baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${endpoint.token}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error ?? `Mail service error (${response.status})`);
  }
  return payload;
}

export async function mailServiceHealth(): Promise<{ status: string } | null> {
  try {
    const endpoint = await resolveEndpoint();
    const response = await fetch(`${endpoint.baseUrl}/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    return (await response.json()) as { status: string };
  } catch {
    return null;
  }
}

export async function mailServiceTestConnection(params: {
  tenantId: string;
  accountId: string;
}): Promise<{ ok: boolean; code?: string; error?: string }> {
  try {
    return await callMailService(`/internal/v1/accounts/${params.accountId}/test-connection`, {
      tenantId: params.tenantId,
    });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function mailServiceSyncNow(params: {
  tenantId: string;
  accountId: string;
}): Promise<{ ok: boolean; jobId?: string }> {
  return callMailService(`/internal/v1/accounts/${params.accountId}/sync-now`, {
    tenantId: params.tenantId,
  });
}

export async function mailServiceSend(params: {
  tenantId: string;
  accountId: string;
  messageId: string;
}): Promise<{ ok: boolean; jobId?: string }> {
  return callMailService("/internal/v1/send", params);
}

export async function mailServiceNotifySync(params: {
  tenantId: string;
  accountId: string;
  reason: "mail" | "calendar";
}): Promise<{ ok: boolean; jobId?: string | null; skipped?: boolean }> {
  return callMailService("/internal/v1/notify-sync", params);
}
