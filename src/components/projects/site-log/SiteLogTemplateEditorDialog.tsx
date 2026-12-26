"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { useT } from "@/i18n/useT";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  formDialogContentClass,
  formDialogFooterClass,
  formDialogFormClass,
} from "@/lib/ui/dialog-form-patterns";
import {
  SITE_LOG_TEMPLATE_INDUSTRIES,
  SITE_LOG_TEMPLATE_PRESETS,
  type SiteLogTemplateIndustry,
} from "@/lib/projects/site-log-template-catalog";

type PhaseRow = { id: string; trade: string; phase_name: string };

export type SiteLogTemplateEditorValues = {
  id?: string;
  name: string;
  industry: string;
  description?: string | null;
  phases: { trade: string; phase_name: string; sort_order: number }[];
};

type Props = {
  open: boolean;
  mode: "create" | "edit";
  saving?: boolean;
  initial?: SiteLogTemplateEditorValues | null;
  onOpenChange: (open: boolean) => void;
  onSave: (input: {
    name: string;
    industry: string;
    description?: string | null;
    phases: { trade: string; phase_name: string; sort_order: number }[];
  }) => Promise<void>;
};

function newPhaseRow(trade = "", phase_name = ""): PhaseRow {
  return { id: crypto.randomUUID(), trade, phase_name };
}

export function SiteLogTemplateEditorDialog({
  open,
  mode,
  saving = false,
  initial,
  onOpenChange,
  onSave,
}: Props) {
  const t = useT();
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [industry, setIndustry] = React.useState<SiteLogTemplateIndustry>("general");
  const [phases, setPhases] = React.useState<PhaseRow[]>([]);

  function applyPreset(next: SiteLogTemplateIndustry) {
    const preset = SITE_LOG_TEMPLATE_PRESETS[next];
    setPhases(
      preset.map((p) => ({
        id: crypto.randomUUID(),
        trade: p.trade,
        phase_name: p.phase_name,
      }))
    );
  }

  React.useEffect(() => {
    if (!open) return;
    if (initial) {
      setName(initial.name);
      setDescription(initial.description ?? "");
      setIndustry((initial.industry as SiteLogTemplateIndustry) || "general");
      setPhases(
        initial.phases.map((p) => ({
          id: crypto.randomUUID(),
          trade: p.trade,
          phase_name: p.phase_name,
        }))
      );
      return;
    }
    setName("");
    setDescription("");
    setIndustry("general");
    applyPreset("general");
  }, [open, initial]);

  function movePhase(index: number, direction: -1 | 1) {
    setPhases((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function handleIndustryChange(value: SiteLogTemplateIndustry) {
    setIndustry(value);
    if (mode === "create" && !initial) {
      applyPreset(value);
      if (!name.trim()) {
        setName(t(`projects.siteLog.templates.industries.${value}`));
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    const payload = phases
      .map((p, index) => ({
        trade: p.trade.trim() || t(`projects.siteLog.templates.industries.${industry}`),
        phase_name: p.phase_name.trim(),
        sort_order: (index + 1) * 10,
      }))
      .filter((p) => p.phase_name.length > 0);
    await onSave({
      name: trimmedName,
      industry,
      description: description.trim() || null,
      phases: payload,
    });
    onOpenChange(false);
  }

  const titleKey =
    mode === "edit"
      ? "projects.siteLog.templates.editTitle"
      : "projects.siteLog.templates.createTitle";
  const descriptionKey =
    mode === "edit"
      ? "projects.siteLog.templates.editDescription"
      : "projects.siteLog.templates.createDescription";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={formDialogContentClass}>
        <DialogHeader className="shrink-0">
          <DialogTitle>{t(titleKey)}</DialogTitle>
          <DialogDescription>{t(descriptionKey)}</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void handleSubmit(e)} className={formDialogFormClass}>
          <ModalDialogBody variant="form" centered={false} className="overflow-hidden">
            <div className="grid shrink-0 gap-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="tpl-name">{t("projects.siteLog.templates.name")}</Label>
                  <Input
                    id="tpl-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("projects.siteLog.templates.namePlaceholder")}
                    autoFocus
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="tpl-industry">{t("projects.siteLog.templates.catalog")}</Label>
                  <select
                    id="tpl-industry"
                    className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    value={industry}
                    onChange={(e) => handleIndustryChange(e.target.value as SiteLogTemplateIndustry)}
                  >
                    {SITE_LOG_TEMPLATE_INDUSTRIES.map((key) => (
                      <option key={key} value={key}>
                        {t(`projects.siteLog.templates.industries.${key}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="tpl-description">{t("projects.siteLog.templates.description")}</Label>
                <Textarea
                  id="tpl-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={t("projects.siteLog.templates.descriptionPlaceholder")}
                  rows={2}
                />
              </div>
            </div>

            <div className="mt-4 flex min-h-0 flex-1 flex-col gap-2">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <Label>{t("projects.siteLog.templates.phases")}</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPhases((prev) => [...prev, newPhaseRow()])}
                >
                  <Plus className="size-3.5" />
                  {t("projects.siteLog.templates.addPhase")}
                </Button>
              </div>
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain rounded-lg border border-[var(--shell-border-subtle)] p-2">
                {phases.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {t("projects.siteLog.templates.noPhases")}
                  </p>
                ) : (
                  phases.map((phase, index) => (
                    <div key={phase.id} className="flex items-center gap-2">
                      <span className="w-5 shrink-0 text-center text-xs text-muted-foreground">
                        {index + 1}
                      </span>
                      <Input
                        value={phase.phase_name}
                        onChange={(e) =>
                          setPhases((prev) =>
                            prev.map((p) =>
                              p.id === phase.id ? { ...p, phase_name: e.target.value } : p
                            )
                          )
                        }
                        placeholder={t("projects.siteLog.templates.phasePlaceholder")}
                        className="min-w-0 flex-1"
                      />
                      <div className="flex shrink-0 flex-col gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-7"
                          disabled={index === 0}
                          aria-label={t("projects.siteLog.templates.movePhaseUp")}
                          onClick={() => movePhase(index, -1)}
                        >
                          <ChevronUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="size-7"
                          disabled={index === phases.length - 1}
                          aria-label={t("projects.siteLog.templates.movePhaseDown")}
                          onClick={() => movePhase(index, 1)}
                        >
                          <ChevronDown className="size-3.5" />
                        </Button>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                        aria-label={t("projects.siteLog.templates.removePhase")}
                        onClick={() => setPhases((prev) => prev.filter((p) => p.id !== phase.id))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </ModalDialogBody>
          <DialogFooter className={formDialogFooterClass}>
            <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={saving || !name.trim()}>
              {mode === "edit" ? t("common.save") : t("projects.siteLog.templates.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
