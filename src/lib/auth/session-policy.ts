export const DEFAULT_SESSION_WARNING_MINUTES = 3;

export type InstallationSessionBounds = {
  inactivityDefaultMinutes: number;
  inactivityMinMinutes: number;
  inactivityMaxMinutes: number;
  timeboxDefaultHours: number;
  timeboxMinHours: number;
  timeboxMaxHours: number;
};

export type EffectiveSessionPolicy = InstallationSessionBounds & {
  inactivityMinutes: number;
  timeboxHours: number;
  warningMinutes: number;
};

export type SessionExpiryReason = "inactivity" | "timebox";

export type SessionExpiryEvaluation = {
  expired: boolean;
  reason: SessionExpiryReason | null;
  secondsUntilInactivity: number;
  secondsUntilTimebox: number;
};

export const DEFAULT_INSTALLATION_SESSION_BOUNDS: InstallationSessionBounds = {
  // 48 h ab letzter Nutzung, spätestens nach 30 Tagen neu anmelden.
  inactivityDefaultMinutes: 4320,
  inactivityMinMinutes: 15,
  inactivityMaxMinutes: 4320,
  timeboxDefaultHours: 720,
  timeboxMinHours: 4,
  timeboxMaxHours: 720,
};

export function isSessionPolicyDisabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.ERP_SESSION_POLICY_DISABLED === "1"
  );
}

export function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.floor(value)));
}

export type InactivityDurationParts =
  | { kind: "minutes"; minutes: number }
  | { kind: "hours"; hours: number }
  | { kind: "hoursMinutes"; hours: number; minutes: number };

/** UI-Labels: unter 60 Min. bleiben Minuten, größere Werte in Stunden (Rest in Minuten). */
export function splitInactivityDuration(totalMinutes: number): InactivityDurationParts {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return { kind: "minutes", minutes: totalMinutes };
  if (minutes === 0) return { kind: "hours", hours };
  return { kind: "hoursMinutes", hours, minutes };
}

export function resolveEffectiveSessionPolicy(
  bounds: InstallationSessionBounds,
  tenantInactivityMinutes: number | null | undefined,
  tenantTimeboxHours: number | null | undefined,
): EffectiveSessionPolicy {
  const inactivityMinutes = clampInt(
    tenantInactivityMinutes ?? bounds.inactivityDefaultMinutes,
    bounds.inactivityMinMinutes,
    bounds.inactivityMaxMinutes,
  );
  const timeboxHours = clampInt(
    tenantTimeboxHours ?? bounds.timeboxDefaultHours,
    bounds.timeboxMinHours,
    bounds.timeboxMaxHours,
  );

  return {
    ...bounds,
    inactivityMinutes,
    timeboxHours,
    warningMinutes: DEFAULT_SESSION_WARNING_MINUTES,
  };
}

export function evaluateSessionExpiry(
  lastActivityAt: Date | null | undefined,
  sessionStartedAt: Date | null | undefined,
  inactivityMinutes: number,
  timeboxHours: number,
  now: Date = new Date(),
): SessionExpiryEvaluation {
  if (!lastActivityAt || !sessionStartedAt) {
    return {
      expired: false,
      reason: null,
      secondsUntilInactivity: inactivityMinutes * 60,
      secondsUntilTimebox: timeboxHours * 3600,
    };
  }

  const inactivityDeadline =
    lastActivityAt.getTime() + inactivityMinutes * 60 * 1000;
  const timeboxDeadline =
    sessionStartedAt.getTime() + timeboxHours * 3600 * 1000;
  const nowMs = now.getTime();

  const secondsUntilInactivity = Math.max(
    0,
    Math.floor((inactivityDeadline - nowMs) / 1000),
  );
  const secondsUntilTimebox = Math.max(
    0,
    Math.floor((timeboxDeadline - nowMs) / 1000),
  );

  if (nowMs >= inactivityDeadline) {
    return {
      expired: true,
      reason: "inactivity",
      secondsUntilInactivity: 0,
      secondsUntilTimebox,
    };
  }

  if (nowMs >= timeboxDeadline) {
    return {
      expired: true,
      reason: "timebox",
      secondsUntilInactivity,
      secondsUntilTimebox: 0,
    };
  }

  return {
    expired: false,
    reason: null,
    secondsUntilInactivity,
    secondsUntilTimebox,
  };
}

export function secondsUntilSessionEnd(
  evaluation: SessionExpiryEvaluation,
): number {
  return Math.min(
    evaluation.secondsUntilInactivity,
    evaluation.secondsUntilTimebox,
  );
}

export function parseInstallationSessionBounds(
  raw: Record<string, unknown> | null | undefined,
): InstallationSessionBounds {
  if (!raw) return DEFAULT_INSTALLATION_SESSION_BOUNDS;

  const num = (key: string, fallback: number) => {
    const value = raw[key];
    return typeof value === "number" && Number.isFinite(value)
      ? Math.floor(value)
      : fallback;
  };

  return {
    inactivityDefaultMinutes: num(
      "inactivity_default_minutes",
      DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityDefaultMinutes,
    ),
    inactivityMinMinutes: num(
      "inactivity_min_minutes",
      DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityMinMinutes,
    ),
    inactivityMaxMinutes: num(
      "inactivity_max_minutes",
      DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityMaxMinutes,
    ),
    timeboxDefaultHours: num(
      "timebox_default_hours",
      DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxDefaultHours,
    ),
    timeboxMinHours: num(
      "timebox_min_hours",
      DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxMinHours,
    ),
    timeboxMaxHours: num(
      "timebox_max_hours",
      DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxMaxHours,
    ),
  };
}

export function parseTouchSessionActivityResult(
  raw: Record<string, unknown> | null | undefined,
): {
  expired: boolean;
  reason: SessionExpiryReason | null;
  policy: Pick<
    EffectiveSessionPolicy,
    "inactivityMinutes" | "timeboxHours" | "warningMinutes"
  >;
  secondsUntilInactivity: number;
  secondsUntilTimebox: number;
} {
  const reasonRaw = raw?.reason;
  const reason =
    reasonRaw === "inactivity" || reasonRaw === "timebox" ? reasonRaw : null;

  return {
    expired: raw?.expired === true,
    reason,
    policy: {
      inactivityMinutes:
        typeof raw?.inactivity_minutes === "number"
          ? raw.inactivity_minutes
          : DEFAULT_INSTALLATION_SESSION_BOUNDS.inactivityDefaultMinutes,
      timeboxHours:
        typeof raw?.timebox_hours === "number"
          ? raw.timebox_hours
          : DEFAULT_INSTALLATION_SESSION_BOUNDS.timeboxDefaultHours,
      warningMinutes:
        typeof raw?.warning_minutes === "number"
          ? raw.warning_minutes
          : DEFAULT_SESSION_WARNING_MINUTES,
    },
    secondsUntilInactivity:
      typeof raw?.seconds_until_inactivity === "number"
        ? raw.seconds_until_inactivity
        : 0,
    secondsUntilTimebox:
      typeof raw?.seconds_until_timebox === "number"
        ? raw.seconds_until_timebox
        : 0,
  };
}

export const SESSION_POLICY_REQUEST_HEADER = "x-easyerp-session-policy";
export const SESSION_TOUCH_TIMEOUT_MS = 600;

export type SessionPolicyRequestPayload = {
  inactivityMinutes: number;
  timeboxHours: number;
  warningMinutes: number;
  sessionStartedAt: string | null;
  lastActivityAt: string | null;
  expired: boolean;
};

export function encodeSessionPolicyRequestHeader(payload: SessionPolicyRequestPayload): string {
  return encodeURIComponent(JSON.stringify(payload));
}

export function decodeSessionPolicyRequestHeader(
  value: string | null | undefined,
): SessionPolicyRequestPayload | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(value));
    if (!parsed || typeof parsed !== "object") return null;
    const row = parsed as Record<string, unknown>;
    if (typeof row.inactivityMinutes !== "number" || typeof row.timeboxHours !== "number") {
      return null;
    }
    return {
      inactivityMinutes: row.inactivityMinutes,
      timeboxHours: row.timeboxHours,
      warningMinutes:
        typeof row.warningMinutes === "number"
          ? row.warningMinutes
          : DEFAULT_SESSION_WARNING_MINUTES,
      sessionStartedAt: typeof row.sessionStartedAt === "string" ? row.sessionStartedAt : null,
      lastActivityAt: typeof row.lastActivityAt === "string" ? row.lastActivityAt : null,
      expired: row.expired === true,
    };
  } catch {
    return null;
  }
}

export function sessionPolicyPayloadFromTouchRaw(
  raw: Record<string, unknown> | null | undefined,
): SessionPolicyRequestPayload | null {
  if (!raw || raw.expired === true) return null;
  const parsed = parseTouchSessionActivityResult(raw);
  return {
    inactivityMinutes: parsed.policy.inactivityMinutes,
    timeboxHours: parsed.policy.timeboxHours,
    warningMinutes: parsed.policy.warningMinutes,
    sessionStartedAt:
      typeof raw.session_started_at === "string" ? raw.session_started_at : null,
    lastActivityAt:
      typeof raw.last_activity_at === "string"
        ? raw.last_activity_at
        : new Date().toISOString(),
    expired: false,
  };
}

export async function raceTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise.then((value) => value),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
