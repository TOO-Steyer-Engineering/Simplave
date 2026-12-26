"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, ImagePlus, ListChecks, MapPin, PenLine, X } from "lucide-react";

import { getSiteLogAttendeeOptions } from "@/app/(main)/dashboard/projects/[projectId]/site-log/actions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useT } from "@/i18n/useT";
import {
  SITE_QUICK_CATEGORIES,
  siteQuickDefaults,
  siteQuickTaskTitle,
  type SiteQuickAction,
  type SiteQuickCategory,
} from "@/lib/site-field/site-quick-capture";
import type { PlanPin } from "@/lib/site-field/site-plan-rooms";
import { appToast } from "@/lib/ui/app-toast";
import { cn } from "@/lib/utils";

import { createSiteQuickEntry } from "./actions";

const CATEGORY_LABEL: Record<SiteQuickCategory, string> = {
  event: "siteField.quick.catEvent",
  obstruction: "siteField.quick.catObstruction",
  important: "siteField.quick.catImportant",
  meeting: "siteField.quick.catMeeting",
};

const MAX_EDGE = 2560;

/** Fotos vor dem Upload auf 2560 px verkleinern: auf der Baustelle ist das Netz oft langsam. */
async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && (file.type === "image/jpeg" || file.type === "image/webp")) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) return file;
    const name = file.name.replace(/\.[^.]+$/, "") || "foto";
    return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

type Photo = { file: File; url: string };

/** Ort aus dem Plan: Raum (Abschnitt eines Gewerks) und Stelle. */
export type SiteQuickPlace = { sectionId: string; pin: PlanPin | null; label: string };

export function SiteQuickCapture({
  projectId,
  open,
  onOpenChange,
  place = null,
  startAction = null,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  place?: SiteQuickPlace | null;
  /** Direkt mit dieser Aktion öffnen (z. B. „Aufgabe hier“ aus dem Raum). */
  startAction?: Exclude<SiteQuickAction, "photo"> | null;
}) {
  const t = useT();
  const cameraRef = useRef<HTMLInputElement>(null);
  const [action, setAction] = useState<SiteQuickAction | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [text, setText] = useState("");
  const [category, setCategory] = useState<SiteQuickCategory>("event");
  const [asTask, setAsTask] = useState(false);
  const [dueDate, setDueDate] = useState("");
  const [assignee, setAssignee] = useState("");
  const [people, setPeople] = useState<{ userId: string; displayName: string }[] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !startAction) return;
    const defaults = siteQuickDefaults(startAction);
    setAction(startAction);
    setCategory(defaults.category);
    setAsTask(defaults.asTask);
  }, [open, startAction]);

  useEffect(() => {
    if (!asTask || people) return;
    let cancelled = false;
    void getSiteLogAttendeeOptions(projectId).then((res) => {
      if (!cancelled) setPeople(res.options.map((o) => ({ userId: o.userId, displayName: o.displayName })));
    });
    return () => {
      cancelled = true;
    };
  }, [asTask, people, projectId]);

  function reset() {
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setAction(null);
    setPhotos([]);
    setText("");
    setCategory("event");
    setAsTask(false);
    setDueDate("");
    setAssignee("");
  }

  function close() {
    reset();
    onOpenChange(false);
  }

  function start(next: SiteQuickAction) {
    const defaults = siteQuickDefaults(next);
    setAction(next);
    setCategory(defaults.category);
    setAsTask(defaults.asTask);
    // Muss im selben Klick passieren, sonst blockt der Browser die Kamera.
    if (defaults.openCamera) cameraRef.current?.click();
  }

  function onPhotosPicked(list: FileList | null) {
    if (!list?.length) return;
    const next = Array.from(list).map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPhotos((prev) => [...prev, ...next]);
    if (!action) setAction("photo");
  }

  async function save() {
    if (!text.trim() && photos.length === 0) {
      appToast.error(t("siteField.quick.emptyText"));
      return;
    }
    setSaving(true);
    try {
      const res = await createSiteQuickEntry(projectId, {
        category,
        text,
        planSectionId: place?.sectionId ?? null,
        planPin: place?.pin ?? null,
        task: asTask
          ? {
              title: siteQuickTaskTitle(text, t("siteField.quick.taskFallback")),
              dueDate: dueDate || null,
              assigneeUserId: assignee || null,
            }
          : null,
      });
      if (!res.ok) {
        appToast.error(t("siteField.quick.failed", { error: res.error }));
        return;
      }
      let failed = 0;
      for (const photo of photos) {
        const body = new FormData();
        body.set("file", await shrinkPhoto(photo.file));
        body.set("entry_id", res.entryId);
        const up = await fetch(`/dashboard/projects/${projectId}/site-log/attachments/upload`, {
          method: "POST",
          body,
        }).catch(() => null);
        if (!up?.ok) failed += 1;
      }
      if (failed > 0) appToast.error(t("siteField.quick.photoFailed", { n: String(failed) }));
      else if (asTask && res.taskError) appToast.error(t("siteField.quick.taskFailed"));
      else appToast.success(t(asTask ? "siteField.quick.savedWithTask" : "siteField.quick.saved"));
      close();
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  const picker = action === null && photos.length === 0;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/35 md:items-center md:p-6"
      data-site-quick-capture
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) close();
      }}
    >
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="hidden"
        onChange={(event) => {
          onPhotosPicked(event.target.files);
          event.target.value = "";
        }}
      />
      {picker ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("siteField.quick.title")}
          className="w-full max-w-md rounded-t-[14px] bg-[var(--shell-card-bg)] px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom,0px))] md:rounded-[8px] md:pb-4"
        >
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-[var(--shell-border-strong)] md:hidden" aria-hidden />
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold">{t("siteField.quick.title")}</h2>
            <button type="button" aria-label={t("siteField.quick.cancel")} className="flex size-10 items-center justify-center" onClick={close}>
              <X className="size-5" strokeWidth={1.5} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-quick-action="photo"
              className="col-span-2 flex flex-col items-center gap-1 rounded-[8px] bg-[var(--theme-button-primary-bg)] px-4 py-5 text-[var(--fg-on-accent)]"
              onClick={() => start("photo")}
            >
              <Camera className="size-7" strokeWidth={1.5} aria-hidden />
              <span className="text-sm font-semibold">{t("siteField.quick.photo")}</span>
              <span className="text-xs opacity-85">{t("siteField.quick.photoHint")}</span>
            </button>
            {(
              [
                ["note", PenLine, "siteField.quick.note"],
                ["obstruction", AlertTriangle, "siteField.quick.obstruction"],
                ["task", ListChecks, "siteField.quick.task"],
              ] as const
            ).map(([key, Icon, label]) => (
              <button
                key={key}
                type="button"
                data-quick-action={key}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-[8px] border border-[var(--shell-border-subtle)] px-3 py-4 text-sm",
                  key === "task" && "col-span-2",
                )}
                onClick={() => start(key)}
              >
                <Icon className="size-6 text-[var(--theme-ink)]" strokeWidth={1.5} aria-hidden />
                {t(label)}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("siteField.quick.title")}
          className="flex h-full w-full flex-col bg-[var(--shell-card-bg)] md:h-auto md:max-h-[90vh] md:max-w-lg md:rounded-[8px]"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--shell-border-subtle)] px-3 pt-[max(0.5rem,env(safe-area-inset-top,0px))] pb-2">
            <button type="button" className="h-10 px-2 text-sm" disabled={saving} onClick={close}>
              {t("siteField.quick.cancel")}
            </button>
            <span className="text-sm font-semibold">{t(`siteField.quick.${action === "obstruction" ? "obstruction" : action === "task" ? "task" : action === "note" ? "note" : "photo"}`)}</span>
            <button
              type="button"
              className="h-10 px-2 text-sm font-semibold text-[var(--theme-ink)] disabled:opacity-50"
              disabled={saving}
              onClick={() => void save()}
            >
              {saving ? t("siteField.quick.saving") : t("siteField.quick.save")}
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {place ? (
              <p data-site-quick-place className="flex items-center gap-1.5 text-sm text-[var(--theme-ink)]">
                <MapPin className="size-4 shrink-0" strokeWidth={1.5} aria-hidden />
                <span className="truncate">{t("sitePlan.capturePlace", { place: place.label })}</span>
              </p>
            ) : null}
            <div className="flex gap-2 overflow-x-auto">
              {photos.map((photo, index) => (
                <div key={photo.url} className="relative size-24 shrink-0 overflow-hidden rounded-[6px] bg-[var(--shell-muted-bg)]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- lokale Vorschau (blob:) */}
                  <img src={photo.url} alt="" className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label={t("siteField.quick.removePhoto")}
                    className="absolute top-1 right-1 flex size-7 items-center justify-center rounded-full bg-black/55 text-white"
                    onClick={() => {
                      URL.revokeObjectURL(photo.url);
                      setPhotos((prev) => prev.filter((_, i) => i !== index));
                    }}
                  >
                    <X className="size-4" strokeWidth={2} />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="flex size-24 shrink-0 flex-col items-center justify-center gap-1 rounded-[6px] border border-dashed border-[var(--shell-border-strong)] text-xs text-[var(--shell-text-secondary)]"
                onClick={() => cameraRef.current?.click()}
              >
                <ImagePlus className="size-6" strokeWidth={1.5} aria-hidden />
                {t("siteField.quick.addPhoto")}
              </button>
            </div>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={t("siteField.quick.textPlaceholder")}
              rows={4}
              autoFocus={action !== "photo"}
              className="w-full rounded-[6px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-3 py-2 text-base outline-none focus-visible:outline-2 focus-visible:outline-[var(--theme-brand-primary)]"
            />
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {SITE_QUICK_CATEGORIES.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={category === key}
                  className={cn(
                    "h-9 rounded-[5px] px-3 text-sm",
                    category === key
                      ? "bg-[var(--theme-tint)] font-semibold text-[var(--theme-ink)]"
                      : "border border-[var(--shell-border-subtle)] text-[var(--shell-text-secondary)]",
                  )}
                  onClick={() => setCategory(key)}
                >
                  {t(CATEGORY_LABEL[key])}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-semibold">{t("siteField.quick.asTask")}</span>
                <span className="block text-xs text-[var(--shell-text-secondary)]">{t("siteField.quick.asTaskHint")}</span>
              </span>
              <Switch checked={asTask} onCheckedChange={setAsTask} />
            </label>
            {asTask ? (
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
                  {t("siteField.quick.assignee")}
                  <select
                    value={assignee}
                    onChange={(event) => setAssignee(event.target.value)}
                    className="h-10 rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-2 text-sm text-[var(--shell-text-primary)]"
                  >
                    <option value="">{t("siteField.quick.assigneeNone")}</option>
                    {(people ?? []).map((person) => (
                      <option key={person.userId} value={person.userId}>
                        {person.displayName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1 text-xs text-[var(--shell-text-secondary)]">
                  {t("siteField.quick.due")}
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    className="h-10 rounded-[5px] border border-[var(--input)] bg-[var(--shell-card-bg)] px-2 text-sm text-[var(--shell-text-primary)]"
                  />
                </label>
              </div>
            ) : null}
          </div>
          <div className="shrink-0 border-t border-[var(--shell-border-subtle)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] md:hidden">
            <Button variant="default" className="h-11 w-full text-base" disabled={saving} onClick={() => void save()}>
              {saving ? t("siteField.quick.saving") : t("siteField.quick.save")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
