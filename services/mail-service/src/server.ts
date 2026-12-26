import Fastify from "fastify";

import { loadConfig } from "./config.js";
import { getPool, withTenant } from "./db/pool.js";
import { createProviderForAccount } from "./providers/factory.js";
import {
  exchangeOAuthCode,
  GOOGLE_GMAIL_SCOPES,
  MICROSOFT_GRAPH_SCOPES,
} from "./providers/oauth/exchange.js";
import { ProviderError } from "./providers/provider.js";
import { enqueueJob } from "./queue/queue.js";
import { enqueueNotifySync } from "./sync/notify-sync.js";
import { PushManager } from "./sync/push-manager.js";

/**
 * easyerp-mail-service: interne HTTP-API (nur easyerp-net / loopback).
 * Synchron nur, was der Nutzer direkt braucht (Test, Sync-Now, Send-Enqueue);
 * alles andere macht der Worker ueber mail.jobs.
 * Auth: Bearer MAIL_SERVICE_TOKEN (konstante Zeit verglichen).
 */

const config = loadConfig();
const pool = getPool(config.databaseUrl);
const app = Fastify({ logger: { level: config.logLevel } });

// ── Sync-Orchestrierung ──────────────────────────────
// Scheduler: enqueued jede Minute faellige folder.sync-Jobs (DB entscheidet,
// was faellig ist — Service bleibt stateless). Push: langlebige Verbindungen.
const SCHEDULER_INTERVAL_MS = 60_000;
const pushManager = new PushManager(pool, config);

let schedulerTicks = 0;
const schedulerTimer = setInterval(() => {
  schedulerTicks += 1;
  void pool
    .query<{ schedule_due_syncs: number }>("SELECT mail.schedule_due_syncs()")
    .then(({ rows }) => {
      const enqueued = rows[0]?.schedule_due_syncs ?? 0;
      if (enqueued > 0) app.log.info(`scheduler enqueued ${enqueued} sync job(s)`);
    })
    .catch((error: unknown) =>
      app.log.error(`scheduler failed: ${error instanceof Error ? error.message : error}`),
    );
  // Retention einmal pro Stunde (Events/Sync-Logs/erledigte Jobs)
  if (schedulerTicks % 60 === 1) {
    void pool
      .query<{ cleanup_retention: Record<string, number> }>("SELECT mail.cleanup_retention()")
      .then(({ rows }) => {
        const result = rows[0]?.cleanup_retention;
        if (result) app.log.info(`retention cleanup: ${JSON.stringify(result)}`);
      })
      .catch((error: unknown) =>
        app.log.error(`retention failed: ${error instanceof Error ? error.message : error}`),
      );
  }
}, SCHEDULER_INTERVAL_MS);

void pushManager
  .start()
  .catch((error) => app.log.error(`push manager start failed: ${error?.message ?? error}`));

async function shutdownOrchestration() {
  clearInterval(schedulerTimer);
  await pushManager.stop();
}
process.on("SIGTERM", () => void shutdownOrchestration());
process.on("SIGINT", () => void shutdownOrchestration());

function timingSafeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

app.addHook("onRequest", async (request, reply) => {
  if (request.url === "/health") return;
  const auth = request.headers.authorization ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token || !timingSafeEquals(token, config.serviceToken)) {
    await reply.code(401).send({ error: "unauthorized" });
  }
});

app.get("/health", async () => {
  const dbCheck = await pool
    .query("SELECT count(*)::int AS pending FROM mail.jobs WHERE status = 'pending'")
    .then((r) => ({ ok: true as const, pendingJobs: Number(r.rows[0].pending) }))
    .catch((error: unknown) => ({
      ok: false as const,
      error: error instanceof Error ? error.message : String(error),
    }));
  return {
    status: dbCheck.ok ? "ok" : "degraded",
    db: dbCheck,
    uptimeSeconds: Math.floor(process.uptime()),
  };
});

type AccountParams = { accountId: string };
type TenantBody = { tenantId?: string };

function requireTenantId(body: unknown): string {
  const tenantId = (body as TenantBody | null)?.tenantId?.trim();
  if (!tenantId) throw Object.assign(new Error("tenantId required"), { statusCode: 400 });
  return tenantId;
}

/** Verbindungstest — synchron (Nutzer wartet im Account-Wizard darauf). */
app.post<{ Params: AccountParams }>("/internal/v1/accounts/:accountId/test-connection", async (request, reply) => {
  const tenantId = requireTenantId(request.body);
  try {
    await withTenant(pool, tenantId, async (client) => {
      const provider = await createProviderForAccount(client, config, request.params.accountId);
      try {
        await provider.testConnection();
        await client.query(`UPDATE mail.email_accounts SET status = 'active', last_error = NULL WHERE id = $1`, [
          request.params.accountId,
        ]);
      } finally {
        await provider.close();
      }
    });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const code = error instanceof ProviderError ? error.code : "unknown";
    await withTenant(pool, tenantId, (client) =>
      client.query(`UPDATE mail.email_accounts SET status = 'error', last_error = $2 WHERE id = $1`, [
        request.params.accountId,
        message.slice(0, 2000),
      ]),
    ).catch(() => undefined);
    return reply.code(422).send({ ok: false, code, error: message });
  }
});

/** Sofort-Sync anstossen — enqueued account.sync_full (Worker arbeitet). */
app.post<{ Params: AccountParams }>("/internal/v1/accounts/:accountId/sync-now", async (request) => {
  const tenantId = requireTenantId(request.body);
  const jobId = await enqueueJob(pool, {
    tenantId,
    accountId: request.params.accountId,
    jobType: "account.sync_full",
    priority: 5,
  });
  return { ok: true, jobId };
});

/** Versand anstossen — Message liegt bereits in mail.email_messages (queued). */
app.post("/internal/v1/send", async (request, reply) => {
  const body = request.body as { tenantId?: string; accountId?: string; messageId?: string };
  const tenantId = requireTenantId(body);
  if (!body.messageId || !body.accountId) {
    return reply.code(400).send({ error: "accountId and messageId required" });
  }
  const jobId = await enqueueJob(pool, {
    tenantId,
    accountId: body.accountId,
    jobType: "message.send",
    payload: { messageId: body.messageId },
    priority: 10,
  });
  return { ok: true, jobId };
});

/** Graph-Webhook → gezielter folder.sync / calendar.sync (debounced). */
app.post("/internal/v1/notify-sync", async (request, reply) => {
  const body = request.body as { tenantId?: string; accountId?: string; reason?: string };
  const tenantId = requireTenantId(body);
  const accountId = body.accountId?.trim();
  if (!accountId) return reply.code(400).send({ error: "accountId required" });
  if (body.reason !== "mail" && body.reason !== "calendar") {
    return reply.code(400).send({ error: "reason must be mail or calendar" });
  }
  const result = await enqueueNotifySync(pool, { tenantId, accountId, reason: body.reason });
  return { ok: true, ...result };
});

/** OAuth-Code-Exchange (Graph/Gmail) — folgt am Phasenende. */
app.post("/internal/v1/oauth/exchange", async (request, reply) => {
  const body = request.body as {
    provider?: "microsoft" | "google";
    tenantId?: string;
    code?: string;
    codeVerifier?: string;
    redirectUri?: string;
    clientId?: string;
    clientSecret?: string;
    tenant?: string;
    createdByUserId?: string | null;
  };
  if (
    !body?.provider ||
    !body.tenantId ||
    !body.code ||
    !body.codeVerifier ||
    !body.redirectUri ||
    !body.clientId ||
    !body.clientSecret
  ) {
    return reply.code(400).send({ error: "missing_params" });
  }

  try {
    const result = await withTenant(pool, body.tenantId, (client) =>
      exchangeOAuthCode(client, config.credentialsKey, {
        provider: body.provider!,
        tenantId: body.tenantId!,
        code: body.code!,
        codeVerifier: body.codeVerifier!,
        redirectUri: body.redirectUri!,
        clientId: body.clientId!,
        clientSecret: body.clientSecret!,
        tenant: body.tenant,
        createdByUserId: body.createdByUserId ?? null,
        scopes: body.provider === "microsoft" ? MICROSOFT_GRAPH_SCOPES : GOOGLE_GMAIL_SCOPES,
      }),
    );
    if (!result.ok) return reply.code(422).send(result);
    return result;
  } catch (error) {
    return reply.code(500).send({ error: error instanceof Error ? error.message : "exchange_error" });
  }
});

app.setErrorHandler((error: unknown, _request, reply) => {
  const statusCode = (error as { statusCode?: number }).statusCode ?? 500;
  const message = error instanceof Error ? error.message : String(error);
  app.log.error(error);
  void reply.code(statusCode).send({ error: message });
});

app
  .listen({ host: "0.0.0.0", port: config.port })
  .then(() => console.log(`[mail-service] listening on :${config.port}`))
  .catch((error) => {
    console.error("[mail-service] fatal:", error);
    process.exit(1);
  });
