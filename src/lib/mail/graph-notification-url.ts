import { resolvePublicAppUrlFromEnv } from "@/lib/server/public-app-url";

/** Public HTTPS endpoint registered with Microsoft Graph subscriptions. */
export function mailGraphNotificationUrl(): string {
  const base = resolvePublicAppUrlFromEnv();
  return `${base}/api/mail/graph/notifications`;
}
