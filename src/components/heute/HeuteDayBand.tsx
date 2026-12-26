"use client";

import { getISOWeek } from "date-fns";
import { PenLine } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PunchClockClient } from "@/app/(main)/dashboard/self-service/timetracking/PunchClockClient";
import { QuickTimeEntryDialog } from "@/app/(main)/dashboard/self-service/timetracking/QuickTimeEntryDialog";
import { SHELL_TAB_CHROME_ACTIVE_SURFACE } from "@/components/nav/shell-tab-chrome-styles";
import { useLocale, useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

export type HeuteTimelineEntry = {
  id: string;
  time: string;
  /** Beginn/Ende als ISO; die Uhrzeit formatiert der Browser in seiner Zeitzone. */
  startsAt?: string | null;
  endsAt?: string | null;
  kind: string;
  label: string;
  sub: string;
  href: string;
  tone: "ok" | "warn" | "bad" | "accent";
};

export type HeuteAttentionItem = {
  id: string;
  title: string;
  sub: string;
  href: string;
};

function weekDays(anchor: Date): Array<{ dow: string; day: string; iso: string; today: boolean }> {
  const start = new Date(anchor);
  const weekday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - weekday);
  const labels = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const todayIso = `${anchor.getFullYear()}-${String(anchor.getMonth() + 1).padStart(2, "0")}-${String(anchor.getDate()).padStart(2, "0")}`;
    return {
      dow: labels[index]!,
      day: String(date.getDate()),
      iso,
      today: iso === todayIso,
    };
  });
}

const TONE: Record<HeuteTimelineEntry["tone"], string> = {
  ok: "var(--tone-ok)",
  warn: "var(--tone-warn)",
  bad: "var(--tone-bad)",
  accent: "var(--theme-brand-primary)",
};

function localDayIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * Termine und Aufgaben des Tages im Browser laden: Tag und Tagesgrenzen kommen aus der
 * Zeitzone des Geräts (wie der Kalender), nicht aus der des Servers.
 */
function useHeuteData(initial?: { timeline: HeuteTimelineEntry[]; attention: HeuteAttentionItem[] }) {
  const [data, setData] = useState(initial ?? { timeline: [], attention: [] });
  const [loaded, setLoaded] = useState(Boolean(initial));
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      const params = new URLSearchParams({
        day: localDayIso(now),
        from: start.toISOString(),
        to: new Date(end.getTime() - 1).toISOString(),
      });
      try {
        const res = await fetch(`/api/heute?${params}`, { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as { timeline: HeuteTimelineEntry[]; attention: HeuteAttentionItem[] };
        if (!cancelled) {
          setData(next);
          setLoaded(true);
        }
      } catch {
        // offline: letzten Stand behalten
      }
    };
    void load();
    const timer = setInterval(() => void load(), 5 * 60_000);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);
  return { ...data, loaded };
}

export function HeuteDayBand({
  employeeId,
  compact = false,
}: {
  employeeId?: string | null;
  /** Veraltet: die Spalte lädt ihre Daten selbst (Zeitzone des Geräts). */
  timeline?: HeuteTimelineEntry[];
  attention?: HeuteAttentionItem[];
  compact?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const { timeline, attention, loaded } = useHeuteData();
  const [quickOpen, setQuickOpen] = useState(false);
  const now = new Date();
  const timeOf = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const days = weekDays(now);
  const kw = getISOWeek(now);

  return (
    <div
      data-simplave-heute
      className={cn("flex min-h-0 flex-1 flex-col", compact ? "border-r border-[var(--color-divider)]" : "")}
    >
      <div className="flex shrink-0 items-baseline gap-2.5 px-4 pt-4 pb-2.5">
        <h1 className={cn("m-0 font-[family-name:var(--font-heading)] font-semibold leading-none", compact ? "text-[22px]" : "text-[30px]")}>
          {t("nav.simplave.heute")}
        </h1>
        <span className="flex-1 text-[12px] font-medium tracking-[0.08em] text-[var(--color-neutral-700)] uppercase">
          {now.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "long" })}
        </span>
        <span className="text-[11.5px] text-[var(--color-neutral-700)]">
          {t("nav.simplave.week", { n: String(kw) })}
        </span>
      </div>
      <div className="flex shrink-0 gap-1 px-4 pb-2.5">
        {days.map((day) => (
          <span
            key={day.iso}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 rounded-[5px] border py-1.5",
              day.today
                ? cn("border-transparent", SHELL_TAB_CHROME_ACTIVE_SURFACE)
                : "border-[var(--color-divider)]",
            )}
          >
            <span className="text-[9.5px] tracking-wide uppercase opacity-75">{day.dow}</span>
            <span className="font-[family-name:var(--font-heading)] text-base leading-none font-semibold">
              {day.day}
            </span>
          </span>
        ))}
      </div>
      {employeeId ? (
        <div className="shrink-0 border-y border-[var(--color-divider)] px-4 py-3">
          <PunchClockClient employeeId={employeeId} embedded />
          {/* Vergessen zu stempeln: Zeit nachtragen, als Fenster über „Heute“ (rechts die Woche). */}
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="mt-2 flex h-8 w-full items-center justify-center gap-1.5 rounded-[5px] border border-[var(--color-divider)] text-[13px] text-[var(--color-neutral-700)] hover:bg-[var(--shell-muted-bg)] hover:text-[var(--shell-text-primary)]"
            data-heute-manual-time
          >
            <PenLine className="size-3.5" aria-hidden />
            {t("nav.simplave.manualTime")}
          </button>
          <QuickTimeEntryDialog employeeId={employeeId} open={quickOpen} onOpenChange={setQuickOpen} />
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="flex flex-col gap-3">
          {attention.length > 0 ? (
            <section>
              <div className="mb-2 flex items-center gap-2">
                <span className="font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.14em] text-[var(--color-neutral-700)] uppercase">
                  {t("nav.simplave.needsYou")}
                </span>
                <span className="h-px flex-1 bg-[var(--color-divider)]" />
              </div>
              <div className="flex flex-col overflow-hidden rounded-[5px] border border-[var(--color-divider)]">
                {attention.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex flex-col gap-0.5 border-b border-[var(--color-divider)] px-3.5 py-2.5 last:border-b-0"
                  >
                    <span className="text-[14.5px] font-semibold leading-snug">{t(item.title)}</span>
                    <span className="text-xs text-[var(--color-neutral-700)]">{item.sub}</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
          <section>
            <div className="mb-2 flex items-center gap-2">
              <span className="font-[family-name:var(--font-heading)] text-[11px] font-semibold tracking-[0.14em] text-[var(--color-neutral-700)] uppercase">
                {t("nav.simplave.today")}
              </span>
              <span className="h-px flex-1 bg-[var(--color-divider)]" />
            </div>
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--color-neutral-700)]">
                {loaded ? t("nav.simplave.todayEmpty") : "…"}
              </p>
            ) : (
              <div className="flex flex-col overflow-hidden rounded-[5px] border border-[var(--color-divider)] px-3.5 pb-2.5 pt-1">
                {timeline.map((entry) => {
                  const past = entry.endsAt ? Date.parse(entry.endsAt) < now.getTime() : false;
                  return (
                  <Link
                    key={entry.id}
                    href={entry.href}
                    className={cn("flex items-stretch gap-2.5", past && "opacity-55")}
                    data-heute-entry={past ? "past" : "upcoming"}
                  >
                    <span className="flex w-11 shrink-0 flex-col items-end pt-3 text-right text-[12.5px] font-semibold text-[var(--color-neutral-700)] tabular-nums">
                      <span>{entry.startsAt ? timeOf(entry.startsAt) : entry.time}</span>
                      {entry.startsAt && entry.endsAt ? (
                        <span className="text-[11px] font-normal">{timeOf(entry.endsAt)}</span>
                      ) : null}
                    </span>
                    <span className="flex w-[13px] shrink-0 flex-col items-center">
                      <span
                        className="mt-3.5 size-[11px] shrink-0 rounded-full border-[1.5px]"
                        style={{ borderColor: TONE[entry.tone], background: "transparent" }}
                      />
                      <span className="w-px flex-1 bg-[var(--color-divider)]" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 py-2.5">
                      <span
                        className="self-start rounded-[5px] border px-1.5 py-px text-[10px] font-medium tracking-[0.07em] uppercase"
                        style={{ borderColor: TONE[entry.tone], color: TONE[entry.tone] }}
                      >
                        {entry.kind}
                      </span>
                      <span className="text-[14.5px] font-semibold leading-snug">{entry.label}</span>
                      <span className="text-xs text-[var(--color-neutral-700)]">{entry.sub}</span>
                    </span>
                  </Link>
                  );
                })}
              </div>
            )}
          </section>
          <Link href={Routes.dashboard} className="text-[12.5px] text-[var(--theme-link)]">
            {t("nav.simplave.leitstand")}
          </Link>
        </div>
      </div>
    </div>
  );
}
