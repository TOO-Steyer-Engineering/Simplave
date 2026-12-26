"use client";

import * as React from "react";
import { Paperclip, X } from "lucide-react";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createSiteLogEntry } from "@/app/(main)/dashboard/projects/[projectId]/site-log/actions";
import { useSiteDocLookups } from "@/app/(main)/dashboard/projects/[projectId]/site-docs/SiteDocsPanels";
import { SITE_PRIORITIES } from "@/lib/projects/site-docs";
import {
  SITE_LOG_QUICK_CAPTURE_CATEGORIES,
  SITE_LOG_ATTACHMENT_MIME_TYPES,
  type SiteLogEntryCategory,
} from "@/lib/projects/site-log-types";
import {
  appendCategoryBlock,
  buildCaptureText,
  captureTextHasContent,
  parseCaptureText,
  type CaptureSectionLabels,
} from "@/lib/projects/site-log-capture-sections";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { SiteLogTradePicker } from "./SiteLogTradePicker";
import type { SiteLogTradeOption } from "@/lib/projects/site-log-trade-options";
import {
  SiteLogAttendancePicker,
  buildDefaultAttendanceSelection,
  toSiteLogAttendeeInput,
  type SiteLogAttendanceSelection,
} from "./SiteLogAttendancePicker";
import type { SiteLogAttendeeOption } from "@/lib/projects/site-log-attendee-options";
import { mergeCalendarAttendeesIntoAttendance } from "@/lib/projects/site-log-attendance-from-event";

type CalendarEventOption = {
  id: string;
  subject: string;
  starts_at: string;
  ends_at: string;
  attendees?: Array<{ address: string; name: string | null }>;
};

type PendingAttachmentItem = {
  id: string;
  file: File;
  previewUrl: string | null;
};

function localToday(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function localTime(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function createPendingAttachment(file: File): PendingAttachmentItem {
  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
    file,
    previewUrl: file.type.startsWith("image/") ? URL.createObjectURL(file) : null,
  };
}

function revokePendingAttachment(item: PendingAttachmentItem) {
  if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
}

function sortCategories(categories: SiteLogEntryCategory[]): SiteLogEntryCategory[] {
  return [...categories].sort(
    (a, b) =>
      SITE_LOG_QUICK_CAPTURE_CATEGORIES.indexOf(a) - SITE_LOG_QUICK_CAPTURE_CATEGORIES.indexOf(b)
  );
}

type Props = {
  projectId: string;
  tradeOptions?: SiteLogTradeOption[];
  attendeeOptions?: SiteLogAttendeeOption[];
  currentUserId?: string | null;
  onSaved: () => Promise<void>;
  onActionStateChange?: (state: {
    canSubmit: boolean;
    saving: boolean;
    submit: () => void;
  }) => void;
};

export function SiteLogCaptureForm({
  projectId,
  tradeOptions = [],
  attendeeOptions = [],
  currentUserId = null,
  onSaved,
  onActionStateChange,
}: Props) {
  const t = useT();
  const attachmentInputRef = React.useRef<HTMLInputElement>(null);

  const sectionLabels = React.useMemo<CaptureSectionLabels>(
    () => ({
      event: t("projects.siteLog.entries.categories.event"),
      obstruction: t("projects.siteLog.entries.categories.obstruction"),
      important: t("projects.siteLog.entries.categories.important"),
      photo_note: t("projects.siteLog.entries.categories.photo_note"),
      meeting: t("projects.siteLog.entries.categories.meeting"),
      weather: t("projects.siteLog.entries.categories.weather"),
    }),
    [t]
  );

  const [selectedCategories, setSelectedCategories] = React.useState<SiteLogEntryCategory[]>([
    "event",
  ]);
  const [text, setText] = React.useState(() => buildCaptureText(["event"], sectionLabels));
  const [trade, setTrade] = React.useState("");
  const [miscNote, setMiscNote] = React.useState("");
  const [pendingAttachments, setPendingAttachments] = React.useState<PendingAttachmentItem[]>([]);
  const [appointmentId, setAppointmentId] = React.useState("");
  const [appointments, setAppointments] = React.useState<CalendarEventOption[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = React.useState(true);
  const [attendance, setAttendance] = React.useState<SiteLogAttendanceSelection[]>([]);
  const [areaId, setAreaId] = React.useState("");
  const [companyId, setCompanyId] = React.useState("");
  const [categoryId, setCategoryId] = React.useState("");
  const [priority, setPriority] = React.useState("normal");
  const [followUp, setFollowUp] = React.useState(false);
  const [logDate, setLogDate] = React.useState(localToday);
  const [logTime, setLogTime] = React.useState(localTime);
  const [saving, setSaving] = React.useState(false);
  const lookups = useSiteDocLookups(projectId);

  React.useEffect(() => {
    setAttendance((prev) =>
      prev.length > 0 ? prev : buildDefaultAttendanceSelection(currentUserId, attendeeOptions)
    );
  }, [currentUserId, attendeeOptions]);

  React.useEffect(() => {
    if (!appointmentId) return;

    const applyAttendees = (attendees: Array<{ address: string; name: string | null }>) => {
      if (!attendees.length) return;
      setAttendance((prev) =>
        mergeCalendarAttendeesIntoAttendance(attendees, attendeeOptions, currentUserId, prev)
      );
    };

    const cached = appointments.find((event) => event.id === appointmentId);
    if (cached?.attendees?.length) {
      applyAttendees(cached.attendees);
      return;
    }

    void fetch(`/api/calendar/events/${appointmentId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { attendees?: Array<{ address: string; name: string | null }> } | null) => {
        if (!data?.attendees?.length) return;
        applyAttendees(data.attendees);
      })
      .catch(() => undefined);
  }, [appointmentId, appointments, attendeeOptions, currentUserId]);

  React.useEffect(() => {
    let cancelled = false;
    setAppointmentsLoading(true);
    const today = new Date();
    const from = new Date(today);
    from.setDate(from.getDate() - 7);
    const to = new Date(today);
    to.setDate(to.getDate() + 14);
    const params = new URLSearchParams({
      from: from.toISOString(),
      to: to.toISOString(),
      limit: "100",
    });
    void fetch(`/api/calendar/events?${params}`)
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((data: { events: CalendarEventOption[] }) => {
        if (!cancelled) setAppointments(data.events ?? []);
      })
      .catch(() => {
        if (!cancelled) setAppointments([]);
      })
      .finally(() => {
        if (!cancelled) setAppointmentsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const pendingAttachmentsRef = React.useRef(pendingAttachments);
  pendingAttachmentsRef.current = pendingAttachments;

  React.useEffect(() => {
    return () => {
      pendingAttachmentsRef.current.forEach(revokePendingAttachment);
    };
  }, []);

  function toggleCategory(cat: SiteLogEntryCategory) {
    if (selectedCategories.includes(cat)) {
      if (selectedCategories.length === 1) return;
      const next = selectedCategories.filter((item) => item !== cat);
      const parsed = parseCaptureText(text, selectedCategories, sectionLabels);
      setSelectedCategories(next);
      setText(buildCaptureText(next, sectionLabels, parsed));
      return;
    }

    const next = sortCategories([...selectedCategories, cat]);
    const parsed = parseCaptureText(text, selectedCategories, sectionLabels);
    setSelectedCategories(next);
    setText(appendCategoryBlock(text, cat, sectionLabels, parsed[cat]));
  }

  async function uploadEntryAttachment(entryId: string, file: File) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("entry_id", entryId);
    const res = await fetch(
      `/dashboard/projects/${projectId}/site-log/attachments/upload`,
      { method: "POST", body: formData }
    );
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? "Upload failed");
    }
  }

  const canSubmit =
    captureTextHasContent(text, selectedCategories, sectionLabels) ||
    pendingAttachments.length > 0;

  function addPendingAttachments(files: FileList | null) {
    if (!files?.length) return;
    setPendingAttachments((prev) => [...prev, ...Array.from(files).map(createPendingAttachment)]);
  }

  function removePendingAttachment(id: string) {
    setPendingAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) revokePendingAttachment(target);
      return prev.filter((item) => item.id !== id);
    });
  }

  function clearPendingAttachments() {
    setPendingAttachments((prev) => {
      prev.forEach(revokePendingAttachment);
      return [];
    });
  }

  function resetForm() {
    const defaultCategories: SiteLogEntryCategory[] = ["event"];
    setSelectedCategories(defaultCategories);
    setText(buildCaptureText(defaultCategories, sectionLabels));
    setTrade("");
    setMiscNote("");
    clearPendingAttachments();
    if (attachmentInputRef.current) attachmentInputRef.current.value = "";
    setAppointmentId("");
    setAreaId("");
    setCompanyId("");
    setCategoryId("");
    setPriority("normal");
    setFollowUp(false);
    setAttendance(buildDefaultAttendanceSelection(currentUserId, attendeeOptions));
  }

  async function handleSubmit() {
    if (!canSubmit) return;
    setSaving(true);
    try {
      const occurred = new Date(`${logDate}T${logTime}:00`);
      const occurredAt = Number.isNaN(occurred.getTime()) ? new Date().toISOString() : occurred.toISOString();
      const sections = parseCaptureText(text, selectedCategories, sectionLabels);
      const entryId = await createSiteLogEntry(projectId, {
        log_date: logDate,
        occurred_at: occurredAt,
        category: selectedCategories[0] ?? "event",
        trade: trade.trim() || undefined,
        weather: miscNote.trim() || undefined,
        events: text.trim() || undefined,
        important_factors: sections.important?.trim() || undefined,
        unforeseen_factors: sections.obstruction?.trim() || undefined,
        appointment_event_id: appointmentId || null,
        attendees: toSiteLogAttendeeInput(attendance),
        area_id: areaId || null,
        company_id: companyId || null,
        category_id: categoryId || null,
        priority,
        follow_up: followUp,
      });
      if (entryId && pendingAttachments.length > 0) {
        await Promise.all(
          pendingAttachments.map((item) => uploadEntryAttachment(entryId, item.file))
        );
      }
      resetForm();
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  const submitRef = React.useRef(handleSubmit);
  submitRef.current = handleSubmit;

  React.useEffect(() => {
    onActionStateChange?.({
      canSubmit,
      saving,
      submit: () => void submitRef.current(),
    });
  }, [canSubmit, saving, onActionStateChange]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm text-[var(--shell-text-secondary)]">
            {t("siteDocs.date")}
            <Input type="date" value={logDate} onChange={(event) => setLogDate(event.target.value)} />
          </label>
          <label className="text-sm text-[var(--shell-text-secondary)]">
            {t("siteDocs.entryTime")}
            <Input type="time" value={logTime} onChange={(event) => setLogTime(event.target.value)} />
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-sm text-[var(--shell-text-secondary)]">
            {t("siteDocs.area")}
            <select
              className="mt-1 h-8 w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-transparent px-2"
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
            >
              <option value="">{t("siteDocs.none")}</option>
              {(lookups?.areas ?? []).map((area) => (
                <option key={area.id} value={area.id}>
                  {area.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-[var(--shell-text-secondary)]">
            {t("siteDocs.company")}
            <select
              className="mt-1 h-8 w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-transparent px-2"
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
            >
              <option value="">{t("siteDocs.none")}</option>
              {(lookups?.companies ?? []).map((company) => (
                <option key={company.id} value={company.id}>
                  {company.company_name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-[var(--shell-text-secondary)]">
            {t("siteDocs.category")}
            <select
              className="mt-1 h-8 w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-transparent px-2"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">{t("siteDocs.none")}</option>
              {(lookups?.categories ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-[var(--shell-text-secondary)]">
            {t("siteDocs.priorityLabel")}
            <select
              className="mt-1 h-8 w-full rounded-[5px] border border-[var(--shell-border-subtle)] bg-transparent px-2"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
            >
              {SITE_PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {t(`siteDocs.priority.${item}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={followUp} onChange={(e) => setFollowUp(e.target.checked)} />
          {t("siteDocs.followUp")}
        </label>

        <div className="flex flex-wrap gap-2">
          {SITE_LOG_QUICK_CAPTURE_CATEGORIES.map((cat) => {
            const active = selectedCategories.includes(cat);
            return (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => toggleCategory(cat)}
              >
                {sectionLabels[cat]}
              </Button>
            );
          })}
        </div>

        <Textarea
          className="field-sizing-fixed h-32 min-h-32 max-h-32 shrink-0 resize-none font-mono text-sm leading-relaxed"
          placeholder={t("projects.siteLog.entries.quickPlaceholder")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={6}
        />

        <Input
          className="w-full"
          placeholder={t("projects.siteLog.entries.miscNoteOptional")}
          value={miscNote}
          onChange={(e) => setMiscNote(e.target.value)}
        />

        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-start">
          <SiteLogTradePicker
            className="w-full sm:max-w-sm sm:shrink-0"
            value={trade}
            onChange={setTrade}
            options={tradeOptions}
          />
          {appointmentsLoading ? (
            <Skeleton className="h-10 min-w-0 flex-1 rounded-md" aria-hidden />
          ) : (
            <NativeSelect
              className="w-full min-w-0 flex-1"
              value={appointmentId}
              onChange={(e) => setAppointmentId(e.target.value)}
            >
              <NativeSelectOption value="">{t("projects.siteLog.entries.linkAppointment")}</NativeSelectOption>
              {appointments.map((ev) => (
                <NativeSelectOption key={ev.id} value={ev.id}>
                  {ev.subject} ({formatTime(ev.starts_at)})
                </NativeSelectOption>
              ))}
            </NativeSelect>
          )}
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-medium">{t("projects.siteLog.entries.attendanceLabel")}</p>
          <SiteLogAttendancePicker
            value={attendance}
            onChange={setAttendance}
            options={attendeeOptions}
            currentUserId={currentUserId}
          />
        </div>

        <div className="space-y-2">
          <input
            ref={attachmentInputRef}
            type="file"
            multiple
            accept={SITE_LOG_ATTACHMENT_MIME_TYPES.join(",")}
            className="sr-only"
            onChange={(e) => {
              addPendingAttachments(e.target.files);
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => attachmentInputRef.current?.click()}
            >
              <Paperclip className="size-3.5" aria-hidden />
              {t("projects.siteLog.entries.attachmentsAdd")}
            </Button>
            <span className="text-xs text-muted-foreground">
              {pendingAttachments.length > 0
                ? t("projects.siteLog.entries.attachmentsSelected", {
                    count: pendingAttachments.length,
                  })
                : t("projects.siteLog.entries.attachmentsHint")}
            </span>
          </div>
          {pendingAttachments.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {pendingAttachments.map((item) => (
                <li
                  key={item.id}
                  className="group relative overflow-hidden rounded-lg border bg-background"
                >
                  {item.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-28 w-28 object-cover"
                    />
                  ) : (
                    <div className="flex h-28 w-28 flex-col items-center justify-center gap-1.5 px-2 text-center">
                      <Paperclip className="size-5 text-muted-foreground" aria-hidden />
                      <span className="line-clamp-3 text-[10px] leading-tight text-muted-foreground">
                        {item.file.name}
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    className="absolute top-1 right-1 rounded-full border bg-background/90 p-0.5 text-muted-foreground shadow-sm hover:bg-background hover:text-foreground"
                    aria-label={t("projects.siteLog.entries.attachmentsRemove")}
                    onClick={() => removePendingAttachment(item.id)}
                  >
                    <X className="size-3.5" />
                  </button>
                  {item.previewUrl ? (
                    <span className="absolute inset-x-0 bottom-0 truncate bg-background/85 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                      {item.file.name}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </div>
  );
}
