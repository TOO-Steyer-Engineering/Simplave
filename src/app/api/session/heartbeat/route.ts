import { NextResponse } from "next/server";
import { createClient } from "@/lib/database/server";
import {
  isSessionPolicyDisabled,
  parseTouchSessionActivityResult,
} from "@/lib/auth/session-policy";

export async function POST() {
  if (isSessionPolicyDisabled()) {
    return NextResponse.json({ ok: true, disabled: true });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }

  const { data, error } = await supabase.rpc("touch_session_activity");
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const parsed = parseTouchSessionActivityResult(
    (Array.isArray(data) ? data[0] : data) as Record<string, unknown>,
  );

  if (parsed.expired) {
    await supabase.auth.signOut();
    return NextResponse.json({ expired: true, reason: parsed.reason }, { status: 401 });
  }

  const { data: policyRaw } = await supabase.rpc("get_my_session_policy");
  const policy = (Array.isArray(policyRaw) ? policyRaw[0] : policyRaw) as
    | Record<string, unknown>
    | null
    | undefined;

  return NextResponse.json({
    ok: true,
    expired: false,
    lastActivityAt:
      typeof policy?.last_activity_at === "string" ? policy.last_activity_at : null,
    sessionStartedAt:
      typeof policy?.session_started_at === "string" ? policy.session_started_at : null,
    secondsUntilInactivity: parsed.secondsUntilInactivity,
    secondsUntilTimebox: parsed.secondsUntilTimebox,
  });
}
