export const MFA_SETUP_PATH = "/settings/app/security";

export type MyMfaStatus = {
  enrolled: boolean;
  deadline: string | null;
  grace_expired: boolean;
};

/** Dev: MFA-Grace-Check pro Navigation spart einen PostgREST-Roundtrip. */
export function shouldSkipProxyMfaCheck(): boolean {
  return process.env.NODE_ENV === "development" && process.env.ERP_DEV_PROXY_MFA !== "1";
}

export function parseMyMfaStatus(raw: unknown): MyMfaStatus | null {
  const row = Array.isArray(raw) ? raw[0] : raw;
  if (!row || typeof row !== "object") return null;
  const record = row as Record<string, unknown>;
  if (typeof record.enrolled !== "boolean" || typeof record.grace_expired !== "boolean") {
    return null;
  }
  return {
    enrolled: record.enrolled,
    deadline:
      typeof record.deadline === "string"
        ? record.deadline
        : record.deadline instanceof Date
          ? record.deadline.toISOString()
          : null,
    grace_expired: record.grace_expired,
  };
}

export function isMfaEnrollmentRequired(
  status: { enrolled: boolean; grace_expired: boolean } | null,
): boolean {
  return Boolean(status && status.enrolled === false && status.grace_expired === true);
}

export function shouldShowMfaReminder(
  status: { enrolled: boolean } | null,
  dismissed: boolean,
): boolean {
  return Boolean(status && !dismissed && !status.enrolled);
}

export function mfaReminderBodyKind(status: {
  grace_expired: boolean;
  deadline: string | null;
}): "required" | "dueToday" | "daysLeft" {
  if (status.grace_expired) return "required";
  if (!status.deadline) return "daysLeft";
  const daysLeft = Math.max(
    0,
    Math.ceil((new Date(status.deadline).getTime() - Date.now()) / 86_400_000),
  );
  return daysLeft <= 0 ? "dueToday" : "daysLeft";
}

export function isMfaSetupPath(pathname: string): boolean {
  return pathname === MFA_SETUP_PATH || pathname.startsWith(`${MFA_SETUP_PATH}/`);
}
