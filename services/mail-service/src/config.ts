/**
 * Konfiguration ausschliesslich ueber ENV (vom EasyERP-Runtime-Installer
 * beim Container-Start injiziert; Werte stammen aus data/runtime-config.json).
 */

export type MailOAuthEnvConfig = {
  clientId: string;
  clientSecret: string;
  tenant?: string | null;
};

export type MailServiceConfig = {
  databaseUrl: string;
  credentialsKey: string;
  serviceToken: string;
  port: number;
  workerConcurrency: number;
  logLevel: string;
  /** storage-api fuer Attachment-Blobs (optional — ohne bleibt download_status pending) */
  storageUrl: string | null;
  storageServiceKey: string | null;
  /** Blobs bis zu dieser Groesse werden direkt im Sync-Job hochgeladen. */
  attachmentInlineLimitBytes: number;
  /** Fallback OAuth-App fuer Token-Refresh (wenn nicht am Konto gespeichert). */
  microsoftOAuth: MailOAuthEnvConfig | null;
  googleOAuth: MailOAuthEnvConfig | null;
};

function readOAuthEnv(prefix: "MICROSOFT" | "GOOGLE"): MailOAuthEnvConfig | null {
  const clientId = process.env[`MAIL_OAUTH_${prefix}_CLIENT_ID`]?.trim();
  const clientSecret = process.env[`MAIL_OAUTH_${prefix}_CLIENT_SECRET`]?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    tenant: prefix === "MICROSOFT" ? process.env.MAIL_OAUTH_MICROSOFT_TENANT?.trim() || "common" : null,
  };
}

export function loadConfig(): MailServiceConfig {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const credentialsKey = process.env.MAIL_CREDENTIALS_KEY?.trim();
  const serviceToken = process.env.MAIL_SERVICE_TOKEN?.trim();

  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  if (!credentialsKey) throw new Error("MAIL_CREDENTIALS_KEY is required");
  if (!serviceToken) throw new Error("MAIL_SERVICE_TOKEN is required");

  return {
    databaseUrl,
    credentialsKey,
    serviceToken,
    port: Number(process.env.PORT ?? 8025),
    workerConcurrency: Math.max(1, Number(process.env.MAIL_WORKER_CONCURRENCY ?? 4)),
    logLevel: process.env.LOG_LEVEL ?? "info",
    storageUrl: process.env.STORAGE_URL?.trim() || null,
    storageServiceKey: process.env.STORAGE_SERVICE_KEY?.trim() || null,
    attachmentInlineLimitBytes: Number(process.env.MAIL_ATTACHMENT_INLINE_LIMIT_BYTES ?? 10_485_760),
    microsoftOAuth: readOAuthEnv("MICROSOFT"),
    googleOAuth: readOAuthEnv("GOOGLE"),
  };
}
