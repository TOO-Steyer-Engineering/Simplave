"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { Button } from "@/components/ui/button";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/useT";
import {
  splitInactivityDuration,
  type EffectiveSessionPolicy,
  type InstallationSessionBounds,
} from "@/lib/auth/session-policy";
import { formDialogControlClass, formDialogFieldStackClass } from "@/lib/ui/dialog-form-patterns";
import { setTenantSessionPolicyAction } from "./actions";

type SessionPolicySettingsProps = {
  tenantId: string;
  bounds: InstallationSessionBounds;
  tenantInactivityMinutes: number | null;
  tenantTimeboxHours: number | null;
  effective: EffectiveSessionPolicy;
  canManage: boolean;
};

function buildInactivityOptions(min: number, max: number): number[] {
  // Kurze Werte fein, lange grob: 15-Min.-Schritte bis 2 h, Stunden bis 8 h, dann 12/24/48 h.
  const candidates = [15, 30, 45, 60, 90, 120, 180, 240, 360, 480, 720, 1440, 2880, 4320];
  const values = candidates.filter((value) => value >= min && value <= max);
  if (!values.includes(min)) values.unshift(min);
  if (!values.includes(max)) values.push(max);
  return values;
}

function buildTimeboxOptions(min: number, max: number): number[] {
  const candidates = [4, 6, 8, 10, 12, 16, 24, 48, 72, 168, 336, 720];
  return candidates.filter((value) => value >= min && value <= max);
}

function inactivityOptionLabel(
  t: ReturnType<typeof useT>,
  totalMinutes: number,
): string {
  const parts = splitInactivityDuration(totalMinutes);
  if (parts.kind === "minutes") {
    return t("security.session.minutesOption", { count: String(parts.minutes) });
  }
  if (parts.kind === "hours") {
    return t("security.session.hoursOption", { count: String(parts.hours) });
  }
  return t("security.session.hoursMinutesOption", {
    hours: String(parts.hours),
    minutes: String(parts.minutes),
  });
}

export function SessionPolicySettings({
  tenantId,
  bounds,
  tenantInactivityMinutes,
  tenantTimeboxHours,
  effective,
  canManage,
}: SessionPolicySettingsProps) {
  const t = useT();
  const router = useRouter();
  const [inactivity, setInactivity] = React.useState<string>(
    String(tenantInactivityMinutes ?? effective.inactivityMinutes),
  );
  const [timebox, setTimebox] = React.useState<string>(
    String(tenantTimeboxHours ?? effective.timeboxHours),
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [info, setInfo] = React.useState<string | null>(null);

  const inactivityOptions = buildInactivityOptions(
    bounds.inactivityMinMinutes,
    bounds.inactivityMaxMinutes,
  );
  const timeboxOptions = buildTimeboxOptions(
    bounds.timeboxMinHours,
    bounds.timeboxMaxHours,
  );

  async function save() {
    setBusy(true);
    setError(null);
    setInfo(null);
    const result = await setTenantSessionPolicyAction(
      tenantId,
      Number.parseInt(inactivity, 10),
      Number.parseInt(timebox, 10),
    );
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setInfo(t("security.session.tenantSaved"));
    router.refresh();
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-medium">{t("security.session.tenantTitle")}</h2>
        <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">
          {t("security.session.tenantDesc")}
        </p>
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">
          {t("security.session.boundsHint", {
            inactivityMin: String(bounds.inactivityMinMinutes),
            inactivityMax: String(bounds.inactivityMaxMinutes),
            timeboxMin: String(bounds.timeboxMinHours),
            timeboxMax: String(bounds.timeboxMaxHours),
          })}
        </p>
      </div>

      {info ? (
        <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3 py-2 text-sm text-[var(--status-ok-fg)]">
          {info}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className={formDialogFieldStackClass}>
          <label htmlFor="tenant-inactivity" className="text-sm font-medium">
            {t("security.session.inactivityLabel")}
          </label>
          <NativeSelect
            id="tenant-inactivity"
            value={inactivity}
            disabled={!canManage || busy}
            onChange={(event) => setInactivity(event.target.value)}
            className={formDialogControlClass}
          >
            {inactivityOptions.map((minutes) => (
              <option key={minutes} value={minutes}>
                {inactivityOptionLabel(t, minutes)}
              </option>
            ))}
          </NativeSelect>
        </div>

        <div className={formDialogFieldStackClass}>
          <label htmlFor="tenant-timebox" className="text-sm font-medium">
            {t("security.session.timeboxLabel")}
          </label>
          <NativeSelect
            id="tenant-timebox"
            value={timebox}
            disabled={!canManage || busy}
            onChange={(event) => setTimebox(event.target.value)}
            className={formDialogControlClass}
          >
            {timeboxOptions.map((hours) => (
              <option key={hours} value={hours}>
                {t("security.session.hoursOption", { count: String(hours) })}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {!canManage ? (
        <p className="text-sm text-[var(--shell-text-muted)]">
          {t("security.session.tenantReadOnly")}
        </p>
      ) : (
        <Button type="button" variant="default" size="sm" disabled={busy} onClick={() => void save()}>
          {busy ? t("security.twoFactor.loading") : t("security.session.save")}
        </Button>
      )}
    </section>
  );
}
