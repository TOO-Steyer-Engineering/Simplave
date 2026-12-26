import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/database/server";
import {
  deleteWebPushSubscription,
  getVapidKeys,
  isAllowedPushEndpoint,
  saveWebPushSubscription,
} from "@/lib/push/web-push.server";

async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

/** Öffentlicher VAPID-Schlüssel für pushManager.subscribe. */
export async function GET() {
  if (!(await currentUserId())) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  const { publicKey } = await getVapidKeys();
  return NextResponse.json({ publicKey });
}

/** Meldet dieses Gerät für den angemeldeten Benutzer an. */
export async function POST(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const endpoint = body?.endpoint;
  const p256dh = body?.keys?.p256dh;
  const auth = body?.keys?.auth;
  if (!isAllowedPushEndpoint(endpoint) || typeof p256dh !== "string" || typeof auth !== "string" || !p256dh || !auth) {
    return NextResponse.json({ error: "invalid_subscription" }, { status: 400 });
  }

  await saveWebPushSubscription(userId, { endpoint, keys: { p256dh, auth } }, request.headers.get("user-agent")?.slice(0, 500) ?? null);
  return NextResponse.json({ ok: true });
}

/** Meldet dieses Gerät ab. */
export async function DELETE(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
  const body = await request.json().catch(() => null);
  if (typeof body?.endpoint !== "string" || !body.endpoint) {
    return NextResponse.json({ error: "endpoint_required" }, { status: 400 });
  }
  await deleteWebPushSubscription(userId, body.endpoint);
  return NextResponse.json({ ok: true });
}
