import { createServiceRoleClient } from "@/lib/database/server";
import type { HubAttachmentMeta, HubConfig } from "./support-ticket-types";

/**
 * Der Hersteller-Hub (Lizenzen, Support-Weiterleitung) entfällt mit Open Source.
 * Tickets bleiben in der eigenen Instanz; die Hub-Aufrufe unten werden nie erreicht.
 */
export async function loadHubConfig(): Promise<HubConfig | null> {
  return null;
}

const HUB_FETCH_TIMEOUT_MS = 8_000;

async function hubFetch(
  config: HubConfig,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const url = `${config.hubUrl}${path}`;
  const signal = init?.signal ?? AbortSignal.timeout(HUB_FETCH_TIMEOUT_MS);
  return fetch(url, {
    ...init,
    signal,
    headers: {
      Authorization: `Bearer ${config.instanceKey}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
}

export type HubTenantProfile = {
  tenantId: string;
  tenantName: string;
  planTier?: string;
  legalName?: string | null;
  addressLine1?: string | null;
  postalCode?: string | null;
  city?: string | null;
  countryCode?: string | null;
  vatId?: string | null;
  email?: string | null;
  phone?: string | null;
};

const TENANT_PROFILE_OPTIONAL_KEYS = [
  "legalName",
  "addressLine1",
  "postalCode",
  "city",
  "countryCode",
  "vatId",
  "email",
  "phone",
] as const satisfies readonly (keyof HubTenantProfile)[];

function buildTenantUpsertBody(params: HubTenantProfile): Record<string, string | null> {
  const body: Record<string, string | null> = {
    tenantId: params.tenantId,
    tenantName: params.tenantName,
  };
  if (params.planTier !== undefined) body.planTier = params.planTier;
  for (const key of TENANT_PROFILE_OPTIONAL_KEYS) {
    if (key in params) body[key] = params[key] ?? null;
  }
  return body;
}

export async function hubUpsertTenant(
  config: HubConfig,
  params: HubTenantProfile,
): Promise<void> {
  const res = await hubFetch(config, "/api/v1/tenants/upsert", {
    method: "POST",
    body: JSON.stringify(buildTenantUpsertBody(params)),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`hub_upsert_tenant_failed: ${text}`);
  }
}

export async function hubHeartbeat(
  config: HubConfig,
): Promise<{ ok: boolean; tenants: { tenantId: string; suspended: boolean }[] }> {
  const res = await hubFetch(config, "/api/v1/installations/heartbeat", {
    method: "POST",
    body: "{}",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`hub_heartbeat_failed: ${text}`);
  }
  const data = (await res.json()) as {
    ok?: boolean;
    tenants?: { tenantId: string; suspended: boolean }[];
  };
  return { ok: true, tenants: Array.isArray(data.tenants) ? data.tenants : [] };
}

export async function hubCreateTicket(
  config: HubConfig,
  params: {
    tenantId: string;
    type: string;
    module: string;
    subject: string;
    body: string;
    diagnostics: Record<string, unknown>;
    createdByEmail: string | null;
    createdByUserId: string;
    attachments?: HubAttachmentMeta[];
  },
): Promise<{ ticketId: string; messageId: string }> {
  const res = await hubFetch(config, "/api/v1/tickets", {
    method: "POST",
    body: JSON.stringify({
      tenantId: params.tenantId,
      type: params.type,
      module: params.module,
      subject: params.subject,
      body: params.body,
      diagnostics: params.diagnostics,
      createdByEmail: params.createdByEmail,
      createdByUserId: params.createdByUserId,
      attachments: params.attachments,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`hub_create_ticket_failed: ${text}`);
  }

  return (await res.json()) as { ticketId: string; messageId: string };
}

export async function hubPostMessage(
  config: HubConfig,
  params: {
    hubTicketId: string;
    body: string;
    authorType?: "customer" | "support" | "system";
    attachments?: HubAttachmentMeta[];
  },
): Promise<{ messageId: string }> {
  const res = await hubFetch(config, `/api/v1/tickets/${params.hubTicketId}/messages`, {
    method: "POST",
    body: JSON.stringify({
      body: params.body,
      authorType: params.authorType ?? "customer",
      attachments: params.attachments,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`hub_post_message_failed: ${text}`);
  }

  return (await res.json()) as { messageId: string };
}

export async function hubSyncTicket(
  config: HubConfig,
  hubTicketId: string,
  since?: string | null,
): Promise<{
  ticket: { status: string; updated_at: string };
  messages: Array<{
    id: string;
    author_type: string;
    body: string;
    created_at: string;
    attachments: Array<{
      id: string;
      filename: string;
      mimeType: string;
      sizeBytes: number;
      storageMode: string;
      storageRef: string;
    }>;
  }>;
}> {
  const qs = since ? `?since=${encodeURIComponent(since)}` : "";
  const res = await hubFetch(config, `/api/v1/tickets/${hubTicketId}/sync${qs}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`hub_sync_failed: ${text}`);
  }
  return res.json();
}

export async function hubUploadAttachment(
  config: HubConfig,
  file: Buffer,
  filename: string,
  mimeType: string,
): Promise<HubAttachmentMeta> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(file)], { type: mimeType }), filename);

  const res = await fetch(`${config.hubUrl}/api/v1/attachments/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.instanceKey}` },
    body: form,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`hub_upload_failed: ${text}`);
  }

  const data = (await res.json()) as {
    storageRef: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
    storageMode: "hub";
  };

  return {
    filename: data.filename,
    mimeType: data.mimeType,
    sizeBytes: data.sizeBytes,
    storageMode: "hub",
    storageRef: data.storageRef,
  };
}

export async function hubValidateLicense(
  config: HubConfig,
  params: { licenseKey: string; tenantId: string; addonId: string },
): Promise<{ valid: boolean; reason?: string; status?: string; keyMasked?: string }> {
  const res = await hubFetch(config, "/api/v1/licenses/validate", {
    method: "POST",
    body: JSON.stringify(params),
  });
  if (!res.ok) return { valid: false, reason: "hub_error" };
  return res.json();
}

export async function hubActivateLicense(
  config: HubConfig,
  params: {
    licenseKey: string;
    tenantId: string;
    addonId: string;
    userId?: string;
    userEmail?: string;
  },
): Promise<{ ok: boolean; keyMasked?: string }> {
  const res = await hubFetch(config, "/api/v1/licenses/activate", {
    method: "POST",
    body: JSON.stringify(params),
  });
  if (!res.ok) return { ok: false };
  return res.json();
}

export async function persistHubInstallationId(installationId: string): Promise<void> {
  const service = await createServiceRoleClient();
  await service
    .from("installation_settings")
    .update({ vendor_hub_installation_id: installationId })
    .eq("singleton", true);
}
