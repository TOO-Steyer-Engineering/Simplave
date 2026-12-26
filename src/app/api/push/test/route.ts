import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/database/server";
import { sendWebPushToEndpoint } from "@/lib/push/web-push.server";

/** Schickt eine Test-Benachrichtigung an genau dieses Gerät des angemeldeten Benutzers. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (typeof body?.endpoint !== "string" || !body.endpoint) {
    return NextResponse.json({ error: "endpoint_required" }, { status: 400 });
  }
  const result = await sendWebPushToEndpoint(user.id, body.endpoint, {
    title: "Simplave",
    body: "Push-Benachrichtigungen sind auf diesem Gerät aktiv.",
    url: "/settings/app/notifications",
    tag: "push-test",
  });
  if (result.sent === 0) return NextResponse.json({ error: "push_test_failed" }, { status: 502 });
  return NextResponse.json({ ok: true });
}
