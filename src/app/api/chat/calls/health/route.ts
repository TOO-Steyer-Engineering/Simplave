import { NextResponse } from "next/server";

import { probeLivekitHealth } from "@/lib/chat/livekit-health.server";
import { createClient } from "@/lib/database/server";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: "auth" }, { status: 401 });
  }

  if (!(await hasPermission(supabase, PERMISSION_KEYS.CHAT_USE))) {
    return NextResponse.json({ ok: false, error: "forbidden" }, { status: 403 });
  }

  const health = await probeLivekitHealth();
  return NextResponse.json({
    configured: health.configured,
    signalingReachable: health.signalingReachable,
  });
}
