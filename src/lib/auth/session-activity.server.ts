import "server-only";

import { headers } from "next/headers";
import { createClient } from "@/lib/database/server";
import {
  DEFAULT_INSTALLATION_SESSION_BOUNDS,
  type EffectiveSessionPolicy,
  type InstallationSessionBounds,
  SESSION_POLICY_REQUEST_HEADER,
  decodeSessionPolicyRequestHeader,
  isSessionPolicyDisabled,
  parseInstallationSessionBounds,
  parseTouchSessionActivityResult,
  resolveEffectiveSessionPolicy,
  type SessionPolicyRequestPayload,
} from "@/lib/auth/session-policy";

export type MySessionPolicyPayload = EffectiveSessionPolicy & {
  sessionStartedAt: string | null;
  lastActivityAt: string | null;
  secondsUntilInactivity: number;
  secondsUntilTimebox: number;
  expired: boolean;
};

function payloadFromRequestHeader(header: SessionPolicyRequestPayload): MySessionPolicyPayload {
  return {
    ...DEFAULT_INSTALLATION_SESSION_BOUNDS,
    inactivityMinutes: header.inactivityMinutes,
    timeboxHours: header.timeboxHours,
    warningMinutes: header.warningMinutes,
    sessionStartedAt: header.sessionStartedAt,
    lastActivityAt: header.lastActivityAt,
    secondsUntilInactivity: header.inactivityMinutes * 60,
    secondsUntilTimebox: header.timeboxHours * 3600,
    expired: header.expired,
  };
}

export async function initSessionActivity(): Promise<void> {
  if (isSessionPolicyDisabled()) return;
  try {
    const supabase = await createClient();
    await supabase.rpc("init_session_activity");
  } catch {
    // Migration may not be applied yet.
  }
}

export async function touchSessionActivity(): Promise<{
  expired: boolean;
  reason: "inactivity" | "timebox" | null;
}> {
  if (isSessionPolicyDisabled()) {
    return { expired: false, reason: null };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("touch_session_activity");
    if (error) {
      return { expired: false, reason: null };
    }
    const parsed = parseTouchSessionActivityResult(
      (Array.isArray(data) ? data[0] : data) as Record<string, unknown>,
    );
    return { expired: parsed.expired, reason: parsed.reason };
  } catch {
    return { expired: false, reason: null };
  }
}

export async function loadInstallationSessionBounds(): Promise<InstallationSessionBounds> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_installation_session_bounds");
    if (error || !data) return DEFAULT_INSTALLATION_SESSION_BOUNDS;
    return parseInstallationSessionBounds(
      (Array.isArray(data) ? data[0] : data) as Record<string, unknown>,
    );
  } catch {
    return DEFAULT_INSTALLATION_SESSION_BOUNDS;
  }
}

export async function loadMySessionPolicy(): Promise<MySessionPolicyPayload | null> {
  if (isSessionPolicyDisabled()) return null;

  try {
    const headerValue = (await headers()).get(SESSION_POLICY_REQUEST_HEADER);
    const fromHeader = decodeSessionPolicyRequestHeader(headerValue);
    if (fromHeader) return payloadFromRequestHeader(fromHeader);
  } catch {
    // Außerhalb eines Requests: RPC-Fallback
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_my_session_policy");
    if (error || !data) return null;

    const raw = (Array.isArray(data) ? data[0] : data) as Record<string, unknown>;

    return {
      inactivityDefaultMinutes:
        typeof raw.inactivity_minutes === "number" ? raw.inactivity_minutes : DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityDefaultMinutes,
      inactivityMinMinutes:
        typeof raw.inactivity_min_minutes === "number" ? raw.inactivity_min_minutes : DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityMinMinutes,
      inactivityMaxMinutes:
        typeof raw.inactivity_max_minutes === "number" ? raw.inactivity_max_minutes : DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityMaxMinutes,
      timeboxDefaultHours:
        typeof raw.timebox_hours === "number" ? raw.timebox_hours : DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxDefaultHours,
      timeboxMinHours:
        typeof raw.timebox_min_hours === "number" ? raw.timebox_min_hours : DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxMinHours,
      timeboxMaxHours:
        typeof raw.timebox_max_hours === "number" ? raw.timebox_max_hours : DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxMaxHours,
      inactivityMinutes:
        typeof raw.inactivity_minutes === "number" ? raw.inactivity_minutes : DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityDefaultMinutes,
      timeboxHours: typeof raw.timebox_hours === "number" ? raw.timebox_hours : DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxDefaultHours,
      warningMinutes:
        typeof raw.warning_minutes === "number" ? raw.warning_minutes : 3,
      sessionStartedAt:
        typeof raw.session_started_at === "string" ? raw.session_started_at : null,
      lastActivityAt:
        typeof raw.last_activity_at === "string" ? raw.last_activity_at : null,
      secondsUntilInactivity:
        typeof raw.seconds_until_inactivity === "number"
          ? raw.seconds_until_inactivity
          : DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityDefaultMinutes * 60,
      secondsUntilTimebox:
        typeof raw.seconds_until_timebox === "number"
          ? raw.seconds_until_timebox
          : DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxDefaultHours * 3600,
      expired: raw.expired === true,
    };
  } catch {
    return null;
  }
}

export type TenantSessionSettingsPayload = {
  bounds: InstallationSessionBounds;
  tenantInactivityMinutes: number | null;
  tenantTimeboxHours: number | null;
  effective: EffectiveSessionPolicy;
  canManage: boolean;
};

export async function loadTenantSessionSettings(
  tenantId: string,
): Promise<TenantSessionSettingsPayload | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: boundsRaw }, { data: tenantSettings }, { data: isAdmin }] =
    await Promise.all([
      supabase.rpc("get_installation_session_bounds"),
      supabase
        .from("tenant_settings")
        .select("session_inactivity_minutes, session_timebox_hours")
        .eq("tenant_id", tenantId)
        .maybeSingle(),
      supabase.rpc("has_plus_admin"),
    ]);

  const bounds = parseInstallationSessionBounds(
    (Array.isArray(boundsRaw) ? boundsRaw[0] : boundsRaw) as Record<
      string,
      unknown
    >,
  );

  const tenantInactivityMinutes =
    tenantSettings?.session_inactivity_minutes ?? null;
  const tenantTimeboxHours = tenantSettings?.session_timebox_hours ?? null;

  return {
    bounds,
    tenantInactivityMinutes,
    tenantTimeboxHours,
    effective: resolveEffectiveSessionPolicy(
      bounds,
      tenantInactivityMinutes,
      tenantTimeboxHours,
    ),
    canManage: isAdmin === true,
  };
}

export type InstallationSessionPolicyStatus = InstallationSessionBounds;

export async function loadInstallationSessionPolicyStatus(): Promise<InstallationSessionPolicyStatus> {
  return loadInstallationSessionBounds();
}
