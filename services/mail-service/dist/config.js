/**
 * Konfiguration ausschliesslich ueber ENV (vom EasyERP-Runtime-Installer
 * beim Container-Start injiziert; Werte stammen aus data/runtime-config.json).
 */
function readOAuthEnv(prefix) {
    const clientId = process.env[`MAIL_OAUTH_${prefix}_CLIENT_ID`]?.trim();
    const clientSecret = process.env[`MAIL_OAUTH_${prefix}_CLIENT_SECRET`]?.trim();
    if (!clientId || !clientSecret)
        return null;
    return {
        clientId,
        clientSecret,
        tenant: prefix === "MICROSOFT" ? process.env.MAIL_OAUTH_MICROSOFT_TENANT?.trim() || "common" : null,
    };
}
export function loadConfig() {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    const credentialsKey = process.env.MAIL_CREDENTIALS_KEY?.trim();
    const serviceToken = process.env.MAIL_SERVICE_TOKEN?.trim();
    if (!databaseUrl)
        throw new Error("DATABASE_URL is required");
    if (!credentialsKey)
        throw new Error("MAIL_CREDENTIALS_KEY is required");
    if (!serviceToken)
        throw new Error("MAIL_SERVICE_TOKEN is required");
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
//# sourceMappingURL=config.js.map