"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronLeft,
  ClipboardCheck,
  CloudSun,
  Eye,
  FileText,
  ListChecks,
  Lock,
  Map as MapIcon,
  Minus,
  Plus,
  Send,
  Upload,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/i18n/useT";
import type { SiteReportExternalCrew, SiteReportPart } from "@/lib/site-field/site-report-model";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

import {
  listDailyReports,
  loadSiteReportEditor,
  saveSiteReportDraft,
  sendSiteReport,
  type SiteReportEditor,
  type SiteReportListItem,
} from "../report-actions";

function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
}

const inputClass =
  "h-10 w-full rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-2.5 text-sm text-[var(--shell-text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]";

function StatusDot({ status }: { status: SiteReportListItem["status"] }) {
  const tone = status === "signed" ? "ok" : status === "sent" || status === "final" ? "info" : "neutral";
  return <span className={cn("ui-status", `ui-status--${tone}`)} aria-hidden />;
}

export function SiteDailyReports({
  projectId,
  timeZone,
  intlLocale,
}: {
  projectId: string;
  timeZone: string;
  intlLocale: string;
}) {
  const t = useT();
  const [list, setList] = useState<SiteReportListItem[] | null>(null);
  const [openDate, setOpenDate] = useState<string | null>(null);
  const today = todayIn(timeZone);

  const reload = useCallback(() => {
    void listDailyReports(projectId).then(setList).catch(() => setList([]));
  }, [projectId]);
  useEffect(() => reload(), [reload]);

  const dayLabel = useCallback(
    (iso: string) =>
      new Intl.DateTimeFormat(intlLocale, { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(
        new Date(`${iso}T12:00:00Z`),
      ),
    [intlLocale],
  );

  if (openDate) {
    return (
      <ReportEditor
        projectId={projectId}
        logDate={openDate}
        dayLabel={dayLabel}
        intlLocale={intlLocale}
        onBack={() => {
          setOpenDate(null);
          reload();
        }}
      />
    );
  }

  const todayRow = list?.find((r) => r.logDate === today) ?? null;
  return (
    <div className="flex flex-col gap-3" data-site-reports>
      <button
        type="button"
        data-site-report-today
        className="flex items-center gap-3 rounded-[8px] bg-[var(--theme-tint)] px-3 py-3 text-left text-[var(--theme-ink)]"
        onClick={() => setOpenDate(today)}
      >
        <FileText className="size-5 shrink-0" strokeWidth={1.5} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">
            {todayRow?.sentAt ? t("siteReport.todaySent") : todayRow ? t("siteReport.todayContinue") : t("siteReport.todayCreate")}
          </span>
          <span className="block text-xs text-[var(--shell-text-secondary)]">{dayLabel(today)}</span>
        </span>
      </button>
      <label className="flex items-center gap-2 text-xs text-[var(--shell-text-secondary)]">
        {t("siteReport.otherDay")}
        <input
          type="date"
          max={today}
          className="h-9 rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-2 text-sm text-[var(--shell-text-primary)]"
          onChange={(e) => e.target.value && setOpenDate(e.target.value)}
        />
      </label>
      <h2 className="pt-1 text-[11px] font-semibold tracking-[0.08em] text-[var(--shell-text-muted)] uppercase">{t("siteReport.recent")}</h2>
      {list === null ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("common.loading")}</p>
      ) : list.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("siteReport.none")}</p>
      ) : (
        <ul className="divide-y divide-[var(--shell-border-subtle)]">
          {list.map((row) => (
            <li key={row.logDate}>
              <button type="button" className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => setOpenDate(row.logDate)}>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {row.reportNo ? `${t("siteReport.no", { n: String(row.reportNo) })} · ` : ""}
                    {dayLabel(row.logDate)}
                  </span>
                  <span className="block truncate text-xs text-[var(--shell-text-secondary)]">
                    {row.signedAt
                      ? t("siteReport.statusSignedLine")
                      : row.sentAt
                        ? t("siteReport.statusSentLine", { to: row.sentTo.join(", ") || "—" })
                        : t("siteReport.statusDraftLine")}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-[var(--shell-text-secondary)]">
                  <StatusDot status={row.status} />
                  {t(`siteReport.status.${row.status === "final" ? "sent" : row.status}`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const PART_META: { part: SiteReportPart; icon: LucideIcon }[] = [
  { part: "weather", icon: CloudSun },
  { part: "crew", icon: Users },
  { part: "works", icon: ListChecks },
  { part: "progress", icon: ClipboardCheck },
  { part: "obstructions", icon: AlertTriangle },
  { part: "tasks", icon: Check },
  { part: "photos", icon: Camera },
  { part: "plan", icon: MapIcon },
];

function ReportEditor({
  projectId,
  logDate,
  dayLabel,
  intlLocale,
  onBack,
}: {
  projectId: string;
  logDate: string;
  dayLabel: (iso: string) => string;
  intlLocale: string;
  onBack: () => void;
}) {
  const t = useT();
  const [data, setData] = useState<SiteReportEditor | null>(null);
  const [weather, setWeather] = useState("");
  const [workHours, setWorkHours] = useState("");
  const [note, setNote] = useState("");
  const [crew, setCrew] = useState<SiteReportExternalCrew[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [sendOpen, setSendOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = useRef(false);
  const signedRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    void loadSiteReportEditor(projectId, logDate).then((res) => {
      setData(res);
      if (!res) return;
      setWeather(res.weather);
      setWorkHours(res.workHours);
      setNote(res.note);
      setCrew(res.crew);
      setHidden(new Set(res.hiddenParts));
      setExcluded(new Set(res.photos.filter((p) => !p.included).map((p) => p.id)));
      dirty.current = false;
    });
  }, [projectId, logDate]);
  useEffect(() => load(), [load]);

  const draftInput = useMemo(
    () => ({ weather, workHours, note, crew, hiddenParts: [...hidden], excludedPhotoIds: [...excluded] }),
    [weather, workHours, note, crew, hidden, excluded],
  );

  // Entwurf automatisch sichern (eine Sekunde nach der letzten Änderung).
  useEffect(() => {
    if (!data || data.locked || !dirty.current) return;
    const timer = window.setTimeout(() => {
      void saveSiteReportDraft(projectId, logDate, draftInput).then((res) => {
        if (!res.ok) appToast.error(t(res.error));
        else dirty.current = false;
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [draftInput, data, projectId, logDate, t]);

  function change<T>(setter: (v: T) => void) {
    return (v: T) => {
      dirty.current = true;
      setter(v);
    };
  }

  async function openPdf(signed = false) {
    if (data && !data.locked && dirty.current) {
      await saveSiteReportDraft(projectId, logDate, draftInput);
      dirty.current = false;
    }
    const params = new URLSearchParams({ date: logDate, ...(signed ? { signed: "1" } : {}) });
    window.open(`/dashboard/projects/${projectId}/site-report/pdf?${params.toString()}`, "_blank", "noopener");
  }

  async function uploadSigned(file: File) {
    setBusy(true);
    try {
      const body = new FormData();
      body.set("date", logDate);
      body.set("file", file);
      const res = await fetch(`/dashboard/projects/${projectId}/site-report/signed`, { method: "POST", body });
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        appToast.error(t(json?.error?.startsWith("siteReport.") ? json.error : "siteReport.errors.failed"));
        return;
      }
      appToast.success(t("siteReport.signedUploaded"));
      load();
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-3">
        <BackRow label={t("siteReport.back")} onBack={onBack} title={dayLabel(logDate)} />
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("common.loading")}</p>
      </div>
    );
  }

  const sentDate = data.sentAt
    ? new Intl.DateTimeFormat(intlLocale, { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(data.sentAt))
    : null;
  const title = data.reportNo ? `${t("siteReport.no", { n: String(data.reportNo) })} · ${dayLabel(logDate)}` : dayLabel(logDate);

  if (data.locked) {
    return (
      <div className="flex flex-col gap-3" data-site-report-locked>
        <BackRow label={t("siteReport.back")} onBack={onBack} title={title} />
        <div className="flex items-start gap-2 rounded-[8px] bg-[var(--theme-tint)] px-3 py-2.5 text-sm text-[var(--theme-ink)]">
          <Lock className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden />
          <span>
            <span className="block font-semibold">{t("siteReport.lockedTitle", { date: sentDate ?? "" })}</span>
            <span className="block text-xs text-[var(--shell-text-secondary)]">
              {data.sentTo.length ? t("siteReport.sentTo", { to: data.sentTo.join(", ") }) : t("siteReport.lockedNoMail")}
            </span>
          </span>
        </div>
        <Button variant="outline" className="h-11" onClick={() => void openPdf()}>
          <Eye className="size-4" strokeWidth={1.5} aria-hidden />
          {t("siteReport.viewPdf")}
        </Button>
        <div className="rounded-[8px] border border-[var(--shell-border-subtle)] p-3">
          <p className="text-sm font-semibold">{t("siteReport.signedTitle")}</p>
          <p className="mb-2 text-xs text-[var(--shell-text-secondary)]">
            {data.hasSigned ? t("siteReport.signedReceived") : t("siteReport.signedHint")}
          </p>
          <input
            ref={signedRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void uploadSigned(file);
            }}
          />
          <div className="flex flex-wrap gap-2">
            {data.hasSigned ? (
              <Button variant="outline" onClick={() => void openPdf(true)}>
                <Eye className="size-4" strokeWidth={1.5} aria-hidden />
                {t("siteReport.viewSigned")}
              </Button>
            ) : null}
            <Button data-site-report-upload-signed disabled={busy} onClick={() => signedRef.current?.click()}>
              <Upload className="size-4" strokeWidth={1.5} aria-hidden />
              {data.hasSigned ? t("siteReport.replaceSigned") : t("siteReport.uploadSigned")}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const s = data.summary;
  const partLine: Record<SiteReportPart, string> = {
    weather: [weather || data.weatherSuggestion, workHours || data.workHoursSuggestion].filter(Boolean).join(" · ") || t("siteReport.partEmpty"),
    crew: t("siteReport.crewLine", { own: String(s.ownPersons), hours: s.ownHours === null ? "—" : s.ownHours.toLocaleString(intlLocale), ext: String(crew.reduce((a, c) => a + c.persons, 0)) }),
    works: t("siteReport.worksLine", { n: String(s.entries), rooms: String(s.rooms) }),
    progress: t("siteReport.progressLine", { n: String(s.phasesDone) }),
    obstructions: t("siteReport.obstructionsLine", { n: String(s.obstructions) }),
    tasks: t("siteReport.tasksLine", { n: String(s.newTasks) }),
    photos: t("siteReport.photosLine", { n: String(data.photos.length - excluded.size), total: String(data.photos.length) }),
    plan: t("siteReport.planLine"),
  };

  return (
    <div className="flex flex-col gap-3" data-site-report-editor>
      <BackRow label={t("siteReport.back")} onBack={onBack} title={title} />
      {data.isEmpty ? (
        <p className="rounded-[6px] bg-[var(--shell-muted-bg)] px-3 py-2 text-xs text-[var(--shell-text-secondary)]">{t("siteReport.emptyDay")}</p>
      ) : null}
      <ul className="divide-y divide-[var(--shell-border-subtle)]">
        {PART_META.map(({ part, icon: Icon }) => (
          <li key={part} className="flex items-center gap-3 py-2.5">
            <Icon className="size-[18px] shrink-0 text-[var(--theme-ink)]" strokeWidth={1.5} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-sm">{t(`siteReport.parts.${part}`)}</span>
              <span className="block truncate text-xs text-[var(--shell-text-secondary)]">{partLine[part]}</span>
            </span>
            <Switch
              checked={!hidden.has(part)}
              aria-label={t(`siteReport.parts.${part}`)}
              onCheckedChange={(on) =>
                change<Set<string>>(setHidden)(
                  (() => {
                    const next = new Set(hidden);
                    if (on) next.delete(part);
                    else next.add(part);
                    return next;
                  })(),
                )
              }
            />
          </li>
        ))}
      </ul>

      {!hidden.has("weather") ? (
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
            {t("siteReport.weather")}
            <input className={inputClass} value={weather} placeholder={data.weatherSuggestion ?? t("siteReport.weatherPlaceholder")} onChange={(e) => change(setWeather)(e.target.value)} />
          </label>
          <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
            {t("siteReport.workHours")}
            <input className={inputClass} value={workHours} placeholder={data.workHoursSuggestion ?? "07:00–16:30"} onChange={(e) => change(setWorkHours)(e.target.value)} />
          </label>
        </div>
      ) : null}

      {!hidden.has("crew") ? (
        <div className="grid gap-2">
          <h3 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--shell-text-muted)] uppercase">{t("siteReport.externalCrew")}</h3>
          {crew.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm">
                {row.company}
                {row.trade ? <span className="text-[var(--shell-text-secondary)]"> · {row.trade}</span> : null}
              </span>
              <button
                type="button"
                aria-label={t("siteReport.fewer")}
                className="flex size-9 items-center justify-center rounded-[5px] border border-[var(--shell-border-subtle)]"
                onClick={() =>
                  change(setCrew)(
                    row.persons <= 1 ? crew.filter((_, i) => i !== index) : crew.map((c, i) => (i === index ? { ...c, persons: c.persons - 1 } : c)),
                  )
                }
              >
                <Minus className="size-4" strokeWidth={1.5} />
              </button>
              <span className="w-6 text-center text-sm tabular-nums">{row.persons}</span>
              <button
                type="button"
                aria-label={t("siteReport.more")}
                className="flex size-9 items-center justify-center rounded-[5px] border border-[var(--shell-border-subtle)]"
                onClick={() => change(setCrew)(crew.map((c, i) => (i === index ? { ...c, persons: c.persons + 1 } : c)))}
              >
                <Plus className="size-4" strokeWidth={1.5} />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-1.5">
            {data.companySuggestions
              .filter((sug) => !crew.some((c) => c.company.toLocaleLowerCase() === sug.company.toLocaleLowerCase()))
              .map((sug) => (
                <button
                  key={sug.company}
                  type="button"
                  className="flex h-8 items-center gap-1 rounded-[5px] border border-[var(--shell-border-subtle)] px-2.5 text-xs"
                  onClick={() => change(setCrew)([...crew, { company: sug.company, trade: sug.trade, persons: 1 }])}
                >
                  <Plus className="size-3.5" strokeWidth={1.5} aria-hidden />
                  {sug.company}
                </button>
              ))}
            <AddCompany onAdd={(company) => change(setCrew)([...crew, { company, trade: "", persons: 1 }])} />
          </div>
        </div>
      ) : null}

      {!hidden.has("photos") && data.photos.length > 0 ? (
        <div className="grid grid-cols-4 gap-1.5" data-site-report-photos>
          {data.photos.map((ph) => {
            const on = !excluded.has(ph.id);
            return (
              <button
                key={ph.id}
                type="button"
                aria-pressed={on}
                aria-label={ph.caption || t("siteReport.photo")}
                className={cn("relative aspect-square overflow-hidden rounded-[5px] bg-[var(--shell-muted-bg)]", !on && "opacity-35")}
                onClick={() => {
                  const next = new Set(excluded);
                  if (on) next.add(ph.id);
                  else next.delete(ph.id);
                  change(setExcluded)(next);
                }}
              >
                {ph.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signierte Vorschau aus dem Speicher
                  <img src={ph.url} alt="" className="size-full object-cover" />
                ) : null}
                {on ? (
                  <span className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-[var(--theme-button-primary-bg)] text-[var(--fg-on-accent)] ring-2 ring-white">
                    <Check className="size-3" strokeWidth={3} aria-hidden />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
        {t("siteReport.note")}
        <textarea
          value={note}
          rows={3}
          placeholder={t("siteReport.notePlaceholder")}
          className="w-full rounded-[6px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-3 py-2 text-sm text-[var(--shell-text-primary)] outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]"
          onChange={(e) => change(setNote)(e.target.value)}
        />
      </label>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <Button variant="outline" className="h-11" data-site-report-preview onClick={() => void openPdf()}>
          <Eye className="size-4" strokeWidth={1.5} aria-hidden />
          {t("siteReport.viewPdf")}
        </Button>
        <Button className="h-11" data-site-report-send onClick={() => setSendOpen(true)}>
          <Send className="size-4" strokeWidth={1.5} aria-hidden />
          {t("siteReport.send")}
        </Button>
      </div>

      {sendOpen ? (
        <SendSheet
          data={data}
          busy={busy}
          onClose={() => setSendOpen(false)}
          onSend={async (payload) => {
            setBusy(true);
            try {
              const res = await sendSiteReport(projectId, logDate, { ...draftInput, ...payload });
              if (!res.ok) {
                appToast.error(t(res.error));
                return;
              }
              appToast.success(
                payload.withoutMail
                  ? t("siteReport.lockedToast", { n: String(res.reportNo ?? "") })
                  : t("siteReport.sentToast", { n: String(res.reportNo ?? "") }),
              );
              setSendOpen(false);
              load();
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}

function BackRow({ label, onBack, title }: { label: string; onBack: () => void; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" className="flex h-9 items-center gap-0.5 pr-2 text-sm text-[var(--theme-ink)]" onClick={onBack}>
        <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden />
        {label}
      </button>
      <h2 className="min-w-0 flex-1 truncate text-right font-[family-name:var(--font-heading)] text-base font-semibold">{title}</h2>
    </div>
  );
}

function AddCompany({ onAdd }: { onAdd: (company: string) => void }) {
  const t = useT();
  const [value, setValue] = useState("");
  return (
    <span className="flex items-center gap-1">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("siteReport.addCompany")}
        className="h-8 w-40 rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-2 text-xs"
        onKeyDown={(e) => {
          if (e.key === "Enter" && value.trim()) {
            e.preventDefault();
            onAdd(value.trim());
            setValue("");
          }
        }}
      />
      {value.trim() ? (
        <button
          type="button"
          aria-label={t("siteReport.addCompany")}
          className="flex size-8 items-center justify-center rounded-[5px] border border-[var(--shell-border-subtle)]"
          onClick={() => {
            onAdd(value.trim());
            setValue("");
          }}
        >
          <Plus className="size-3.5" strokeWidth={1.5} />
        </button>
      ) : null}
    </span>
  );
}

function SendSheet({
  data,
  busy,
  onClose,
  onSend,
}: {
  data: SiteReportEditor;
  busy: boolean;
  onClose: () => void;
  onSend: (payload: { recipients: string[]; subject: string; body: string; saveMailDefault: boolean; withoutMail: boolean }) => void;
}) {
  const t = useT();
  const [recipients, setRecipients] = useState<string[]>(data.recipients);
  const [draft, setDraft] = useState("");
  const [subject, setSubject] = useState(data.mailSubject);
  const [body, setBody] = useState(data.mailBody);
  const [saveDefault, setSaveDefault] = useState(false);

  function addRecipient() {
    const value = draft.trim().replace(/[,;]+$/, "");
    if (!value) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      appToast.error(t("siteReport.errors.badRecipient"));
      return;
    }
    setRecipients((prev) => (prev.includes(value.toLowerCase()) ? prev : [...prev, value.toLowerCase()]));
    setDraft("");
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/35 md:items-center md:p-6"
      data-site-report-send-sheet
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("siteReport.sendTitle")}
        className="flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[14px] bg-[var(--shell-card-bg)] px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom,0px))] md:max-w-lg md:rounded-[8px] md:pb-4"
      >
        <div className="mx-auto mb-2 h-1 w-9 rounded-full bg-[var(--shell-border-strong)] md:hidden" aria-hidden />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold">{t("siteReport.sendTitle")}</h2>
          <button type="button" aria-label={t("common.cancel")} className="flex size-10 items-center justify-center" onClick={onClose}>
            <X className="size-5" strokeWidth={1.5} />
          </button>
        </div>

        {data.mailConfigured ? (
          <div className="flex flex-col gap-3">
            <div className="grid gap-1.5">
              <span className="text-xs text-[var(--shell-text-secondary)]">{t("siteReport.recipients")}</span>
              <div className="flex flex-wrap gap-1.5">
                {recipients.map((r) => (
                  <span key={r} className="flex h-8 items-center gap-1 rounded-[5px] bg-[var(--theme-tint)] pr-1 pl-2.5 text-xs font-medium text-[var(--theme-ink)]">
                    {r}
                    <button type="button" aria-label={t("siteReport.removeRecipient", { email: r })} className="flex size-6 items-center justify-center" onClick={() => setRecipients((prev) => prev.filter((x) => x !== r))}>
                      <X className="size-3.5" strokeWidth={1.5} />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="email"
                  inputMode="email"
                  value={draft}
                  placeholder={t("siteReport.recipientPlaceholder")}
                  className={inputClass}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === "," || e.key === ";") {
                      e.preventDefault();
                      addRecipient();
                    }
                  }}
                  onBlur={addRecipient}
                />
              </div>
            </div>
            <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
              {t("siteReport.subject")}
              <input className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} />
            </label>
            <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
              {t("siteReport.body")}
              <textarea
                value={body}
                rows={7}
                className="w-full rounded-[6px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-3 py-2 text-sm text-[var(--shell-text-primary)]"
                onChange={(e) => setBody(e.target.value)}
              />
              <span>{t("siteReport.placeholders")}</span>
            </label>
            {data.canSaveMailDefault ? (
              <label className="flex items-center justify-between gap-3 text-sm">
                <span>{t("siteReport.saveDefault")}</span>
                <Switch checked={saveDefault} onCheckedChange={setSaveDefault} />
              </label>
            ) : null}
            <div className="flex items-start gap-2 rounded-[8px] bg-[var(--theme-tint)] px-3 py-2 text-xs text-[var(--theme-ink)]">
              <Lock className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.5} aria-hidden />
              <span>{t("siteReport.lockHint")}</span>
            </div>
            <Button
              className="h-11"
              data-site-report-confirm
              disabled={busy || recipients.length === 0}
              onClick={() => onSend({ recipients, subject, body, saveMailDefault: saveDefault, withoutMail: false })}
            >
              <Send className="size-4" strokeWidth={1.5} aria-hidden />
              {busy ? t("siteReport.sending") : t("siteReport.sendConfirm")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="rounded-[6px] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">{t("siteReport.mailMissing")}</p>
            <Button
              className="h-11"
              disabled={busy}
              onClick={() => onSend({ recipients: [], subject: "", body: "", saveMailDefault: false, withoutMail: true })}
            >
              <Lock className="size-4" strokeWidth={1.5} aria-hidden />
              {t("siteReport.lockWithoutMail")}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
