import "server-only";

import webpush from "web-push";

import { createServiceRoleClient } from "@/lib/database/server";
import { getRuntimeWebPushConfig, setRuntimeWebPushConfig } from "@/lib/database/runtime.server";

/**
 * Web Push an installierte Simplave-Apps (iPhone/Android vom Home-Bildschirm, Desktop-Browser).
 * Muster wie in Men's Care: VAPID-Schlüssel aus der Umgebung oder einmal erzeugt und in
 * runtime-config.json gehalten, damit angemeldete Geräte über Deploys hinweg gültig bleiben.
 */

export type WebPushMessage = {
  title: string;
  body: string;
  url?: string;
  tag?: string;
};

export type WebPushSubscriptionInput = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

type SubscriptionRow = { id: string; endpoint: string; p256dh: string; auth: string };

const DEFAULT_SUBJECT = "mailto:support@example.com";

let cachedKeys: { publicKey: string; privateKey: string } | null = null;

export async function getVapidKeys(): Promise<{ publicKey: string; privateKey: string }> {
  if (cachedKeys) return cachedKeys;

  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPublic && envPrivate) {
    cachedKeys = { publicKey: envPublic, privateKey: envPrivate };
    return cachedKeys;
  }

  const stored = await getRuntimeWebPushConfig();
  if (stored?.publicKey && stored.privateKey) {
    cachedKeys = { publicKey: stored.publicKey, privateKey: stored.privateKey };
    return cachedKeys;
  }

  const generated = webpush.generateVAPIDKeys();
  await setRuntimeWebPushConfig({ publicKey: generated.publicKey, privateKey: generated.privateKey });
  cachedKeys = generated;
  return cachedKeys;
}

/** Nur echte Push-Dienste der Browser; der Server postet sonst an keine fremde Adresse. */
const ALLOWED_PUSH_HOST_SUFFIXES = ["push.apple.com", "googleapis.com", "google.com", "mozilla.com", "notify.windows.com"];

export function isAllowedPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      ALLOWED_PUSH_HOST_SUFFIXES.some((suffix) => url.hostname === suffix || url.hostname.endsWith(`.${suffix}`))
    );
  } catch {
    return false;
  }
}

export async function saveWebPushSubscription(
  userId: string,
  subscription: WebPushSubscriptionInput,
  userAgent: string | null,
): Promise<void> {
  const service = await createServiceRoleClient();
  const { error } = await service.from("web_push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      user_agent: userAgent,
    },
    { onConflict: "endpoint" },
  );
  if (error) throw new Error("push_subscription_save_failed");
}

export async function deleteWebPushSubscription(userId: string, endpoint: string): Promise<void> {
  const service = await createServiceRoleClient();
  await service.from("web_push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", userId);
}

async function sendToRows(rows: SubscriptionRow[], msg: WebPushMessage): Promise<{ sent: number; failed: number }> {
  if (rows.length === 0) return { sent: 0, failed: 0 };
  const service = await createServiceRoleClient();
  const { publicKey, privateKey } = await getVapidKeys();
  const subject = process.env.VAPID_SUBJECT?.trim() || DEFAULT_SUBJECT;
  const payload = JSON.stringify(msg);

  const results = await Promise.all(
    rows.map(async (row) => {
      try {
        await webpush.sendNotification(
          { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
          payload,
          { vapidDetails: { subject, publicKey, privateKey }, TTL: 60 * 60 * 12, urgency: "high" },
        );
        await service.from("web_push_subscriptions").update({ last_success_at: new Date().toISOString() }).eq("id", row.id);
        return true;
      } catch (error) {
        const statusCode = (error as { statusCode?: number }).statusCode;
        // 404/410: Gerät hat sich abgemeldet oder die App wurde vom Home-Bildschirm entfernt.
        if (statusCode === 404 || statusCode === 410) {
          await service.from("web_push_subscriptions").delete().eq("id", row.id);
        } else {
          console.error("[WebPush] Senden fehlgeschlagen:", statusCode ?? error);
        }
        return false;
      }
    }),
  );
  const sent = results.filter(Boolean).length;
  return { sent, failed: results.length - sent };
}

/** Push an alle Geräte der genannten Benutzer. Fehler werden protokolliert, nie geworfen. */
export async function sendWebPushToUsers(userIds: string[], msg: WebPushMessage): Promise<{ sent: number; failed: number }> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return { sent: 0, failed: 0 };
  try {
    const service = await createServiceRoleClient();
    const { data } = await service
      .from("web_push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("user_id", ids);
    return await sendToRows((data ?? []) as SubscriptionRow[], msg);
  } catch (error) {
    console.error("[WebPush] Versand nicht möglich:", error);
    return { sent: 0, failed: 0 };
  }
}

export async function sendWebPushToEndpoint(userId: string, endpoint: string, msg: WebPushMessage) {
  const service = await createServiceRoleClient();
  const { data } = await service
    .from("web_push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("endpoint", endpoint)
    .eq("user_id", userId);
  return sendToRows((data ?? []) as SubscriptionRow[], msg);
}
