"use client";

import { useState, useSyncExternalStore } from "react";
import { Clock } from "lucide-react";

import {
  saveTimeReminderSettings,
  type TimeReminderSettings as Settings,
} from "@/app/(main)/settings/app/notifications/time-reminder-actions";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/i18n/useT";
import { browserTimeZone } from "@/lib/regional/browser-time-zone";

const noopSubscribe = () => () => {};

/**
 * Tägliche Erinnerung an die Arbeitszeit (Push und Meldung). Die Zeitzone kommt aus dem Browser,
 * damit die Uhrzeit dort gilt, wo die Person arbeitet, nicht am Sitz der Firma.
 */
export function TimeReminderSettings({ initial }: { initial: Settings }) {
  const t = useT();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [remindAt, setRemindAt] = useState(initial.remindAt);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  // Erst im Browser bekannt; beim Server-Rendern die gespeicherte Zone zeigen.
  const zone = useSyncExternalStore(
    noopSubscribe,
    () => browserTimeZone() ?? "",
    () => initial.timeZone ?? "",
  );

  async function save(next: { enabled: boolean; remindAt: string }) {
    setBusy(true);
    setMessage(null);
    const res = await saveTimeReminderSettings({ ...next, timeZone: browserTimeZone() ?? "Europe/Berlin" }).catch(() => ({ ok: false as const }));
    setBusy(false);
    setMessage(res.ok ? { kind: "ok", text: t("timeReminder.saved") } : { kind: "error", text: t("timeReminder.saveFailed") });
  }

  return (
    <div className="max-w-xl space-y-3">
      <div className="flex items-center gap-2">
        <Clock className="size-4 text-[var(--shell-text-muted)]" aria-hidden />
        <h2 className="text-lg font-medium">{t("timeReminder.settingsTitle")}</h2>
      </div>
      {!initial.available ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("timeReminder.noEmployee")}</p>
      ) : (
        <>
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("timeReminder.settingsHint")}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={enabled}
                disabled={busy}
                onCheckedChange={(value) => {
                  setEnabled(value);
                  void save({ enabled: value, remindAt });
                }}
              />
              {t("timeReminder.enabled")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              {t("timeReminder.time")}
              <Input
                type="time"
                className="w-28"
                value={remindAt}
                disabled={busy || !enabled}
                onChange={(e) => setRemindAt(e.target.value)}
                onBlur={(e) => {
                  if (e.target.value && e.target.value !== initial.remindAt) void save({ enabled, remindAt: e.target.value });
                }}
              />
            </label>
          </div>
          <p className="text-xs text-[var(--shell-text-muted)]">{t("timeReminder.timeZone", { zone })}</p>
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("timeReminder.claudeHint")}</p>
          {message ? (
            <div
              role="status"
              className={
                message.kind === "ok"
                  ? "rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3 py-2 text-sm text-[var(--status-ok-fg)]"
                  : "rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]"
              }
            >
              {message.text}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
