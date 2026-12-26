"use client";

import * as React from "react";
import { Calendar, Pencil, Trash2 } from "lucide-react";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  deleteSiteLogEntry,
  updateSiteLogEntry,
} from "@/app/(main)/dashboard/projects/[projectId]/site-log/actions";
import {
  SITE_LOG_ENTRY_CATEGORY_OPTIONS,
  type SiteLogEntryCategory,
} from "@/lib/projects/site-log-types";

export type SiteLogEntryRow = {
  id: string;
  log_date: string;
  occurred_at: string;
  category: SiteLogEntryCategory;
  trade: string | null;
  weather: string | null;
  events: string | null;
  important_factors: string | null;
  unforeseen_factors: string | null;
  appointment_event_id: string | null;
  created_by: string | null;
};

export type LinkedAppointment = {
  id: string;
  subject: string;
  starts_at: string;
  ends_at: string;
  location: string | null;
};

type CalendarEventOption = {
  id: string;
  subject: string;
  starts_at: string;
  ends_at: string;
};

export type SiteLogEntryAttachment = {
  id: string;
  entry_id: string;
  file_name: string;
  mime_type: string;
  preview_url?: string | null;
};

export type SiteLogEntryAttendee = {
  id: string;
  entry_id: string;
  user_id: string | null;
  display_name: string;
};

type Props = {
  projectId: string;
  entries: SiteLogEntryRow[];
  linkedAppointments: Record<string, LinkedAppointment>;
  attachmentsByEntryId?: Record<string, SiteLogEntryAttachment[]>;
  attendeesByEntryId?: Record<string, SiteLogEntryAttendee[]>;
  canWrite: boolean;
  loading: boolean;
  onRefresh: () => Promise<void>;
};

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function formatDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function groupEntriesByDay(entries: SiteLogEntryRow[]): [string, SiteLogEntryRow[]][] {
  const map = new Map<string, SiteLogEntryRow[]>();
  for (const entry of entries) {
    const day = entry.log_date;
    const list = map.get(day) ?? [];
    list.push(entry);
    map.set(day, list);
  }
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

export function SiteLogEntriesTab({
  projectId,
  entries,
  linkedAppointments,
  attachmentsByEntryId = {},
  attendeesByEntryId = {},
  canWrite,
  loading,
  onRefresh,
}: Props) {
  const t = useT();
  const [appointments, setAppointments] = React.useState<CalendarEventOption[]>([]);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editText, setEditText] = React.useState("");
  const [editCategory, setEditCategory] = React.useState<SiteLogEntryCategory>("event");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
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
      .then((data: { events: CalendarEventOption[] }) => setAppointments(data.events ?? []))
      .catch(() => setAppointments([]));
  }, []);

  async function handleSaveEdit(entryId: string) {
    setSaving(true);
    try {
      await updateSiteLogEntry(projectId, entryId, {
        category: editCategory,
        events: editText.trim(),
      });
      setEditingId(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(entryId: string) {
    if (!window.confirm(t("projects.siteLog.entries.confirmDelete"))) return;
    setSaving(true);
    try {
      await deleteSiteLogEntry(projectId, entryId);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  const grouped = groupEntriesByDay(entries);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-live="polite">
          {Array.from({ length: 2 }).map((_, dayIndex) => (
            <section key={dayIndex} className="space-y-2">
              <Skeleton className="h-4 w-28 rounded-md" />
              <ul className="space-y-2 border-l-2 border-muted pl-4">
                {Array.from({ length: dayIndex === 0 ? 3 : 2 }).map((__, entryIndex) => (
                  <li key={entryIndex} className="space-y-2 rounded-lg border border-[var(--shell-border-subtle)] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Skeleton className="h-3 w-12 rounded-md" />
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                    <Skeleton className="h-4 w-full rounded-md" />
                    <Skeleton className="h-4 w-4/5 rounded-md" />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("projects.siteLog.entries.empty")}</p>
      ) : (
        <div className="space-y-6">
          {grouped.map(([day, dayEntries]) => (
            <section key={day}>
              <h3 className="mb-2 text-sm font-semibold text-muted-foreground">{formatDay(day)}</h3>
              <ul className="space-y-2 border-l-2 border-muted pl-4">
                {dayEntries
                  .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at))
                  .map((entry) => {
                    const linked =
                      linkedAppointments[entry.id] ??
                      (entry.appointment_event_id
                        ? appointments.find((a) => a.id === entry.appointment_event_id)
                        : null);
                    const body =
                      entry.events ??
                      entry.important_factors ??
                      entry.unforeseen_factors ??
                      entry.weather ??
                      "";
                    const isEditing = editingId === entry.id;

                    return (
                      <li key={entry.id} className="relative rounded-lg border bg-background p-3 text-sm">
                        <span className="absolute -left-[1.35rem] top-3 h-2.5 w-2.5 rounded-full bg-primary" />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium tabular-nums">{formatTime(entry.occurred_at)}</span>
                          <Badge variant="secondary">
                            {t(`projects.siteLog.entries.categories.${entry.category}`)}
                          </Badge>
                          {entry.trade ? (
                            <span className="text-xs text-muted-foreground">{entry.trade}</span>
                          ) : null}
                        </div>
                        {isEditing ? (
                          <div className="mt-2 space-y-2">
                            <select
                              className="h-8 rounded-lg border px-2 text-xs"
                              value={editCategory}
                              onChange={(e) =>
                                setEditCategory(e.target.value as SiteLogEntryCategory)
                              }
                            >
                              {SITE_LOG_ENTRY_CATEGORY_OPTIONS.map((cat) => (
                                <option key={cat} value={cat}>
                                  {t(`projects.siteLog.entries.categories.${cat}`)}
                                </option>
                              ))}
                            </select>
                            <Textarea
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              rows={2}
                            />
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                disabled={saving}
                                onClick={() => void handleSaveEdit(entry.id)}
                              >
                                {t("common.save")}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingId(null)}
                              >
                                {t("common.cancel")}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="mt-1 whitespace-pre-wrap">{body}</p>
                            {entry.weather ? (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {t("projects.siteLog.entries.miscNoteLabel")}: {entry.weather}
                              </p>
                            ) : null}
                            {(attendeesByEntryId[entry.id] ?? []).length > 0 ? (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {t("projects.siteLog.entries.attendancePresent")}:{" "}
                                {(attendeesByEntryId[entry.id] ?? [])
                                  .map((attendee) => attendee.display_name)
                                  .join(", ")}
                              </p>
                            ) : null}
                            {(attachmentsByEntryId[entry.id] ?? []).length > 0 ? (
                              <ul className="mt-2 flex flex-wrap gap-2">
                                {(attachmentsByEntryId[entry.id] ?? []).map((att) =>
                                  att.preview_url && att.mime_type.startsWith("image/") ? (
                                    <li key={att.id}>
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={att.preview_url}
                                        alt={att.file_name}
                                        className="max-h-32 rounded-lg border object-cover"
                                      />
                                    </li>
                                  ) : (
                                    <li
                                      key={att.id}
                                      className="rounded-lg border bg-muted/30 px-2 py-1 text-xs text-muted-foreground"
                                    >
                                      {att.file_name}
                                    </li>
                                  )
                                )}
                              </ul>
                            ) : null}
                          </>
                        )}
                        {linked ? (
                          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Calendar className="size-3.5" aria-hidden />
                            <span>
                              {linked.subject} · {formatTime(linked.starts_at)}
                              {linked.location ? ` · ${linked.location}` : ""}
                            </span>
                          </div>
                        ) : null}
                        {canWrite && !isEditing ? (
                          <div className="mt-2 flex gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("common.edit")}
                              onClick={() => {
                                setEditingId(entry.id);
                                setEditText(body);
                                setEditCategory(entry.category);
                              }}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("common.delete")}
                              onClick={() => void handleDelete(entry.id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
