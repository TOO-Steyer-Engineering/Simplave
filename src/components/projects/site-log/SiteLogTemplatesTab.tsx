"use client";

import * as React from "react";
import {
  BookTemplate,
  Check,
  ChevronDown,
  Copy,
  Library,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  SITE_LOG_TEMPLATE_INDUSTRIES,
  groupTemplatesByIndustry,
  sortIndustriesForDisplay,
  type SiteLogTemplateIndustry,
} from "@/lib/projects/site-log-template-catalog";
import {
  SiteLogTemplateEditorDialog,
  type SiteLogTemplateEditorValues,
} from "./SiteLogTemplateEditorDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type SiteLogTemplateRow = {
  id: string;
  name: string;
  industry: string;
  tenant_id: string | null;
  description?: string | null;
  is_system?: boolean;
  phase_count?: number;
};

type Props = {
  templates: SiteLogTemplateRow[];
  selectedSectionId: string | null;
  selectedSectionTemplateId?: string | null;
  canManage?: boolean;
  saving?: boolean;
  onApply: (sectionId: string, templateId: string) => Promise<void>;
  onCreate: (input: {
    name: string;
    industry: string;
    description?: string | null;
    phases: { trade: string; phase_name: string; sort_order: number }[];
  }) => Promise<void>;
  onUpdate: (
    templateId: string,
    input: {
      name: string;
      industry: string;
      description?: string | null;
      phases: { trade: string; phase_name: string; sort_order: number }[];
    }
  ) => Promise<void>;
  onDuplicate: (templateId: string) => Promise<void>;
  onLoadForEdit: (templateId: string) => Promise<SiteLogTemplateEditorValues>;
  onSaveSectionAsTemplate?: (name: string, industry: string) => Promise<void>;
  onDelete?: (templateId: string) => Promise<void>;
};

function TemplateCard({
  tpl,
  isActive,
  canManage,
  selectedSectionId,
  saving,
  showEdit,
  showDelete,
  expandablePhases,
  duplicateLabel,
  duplicateIcon,
  onApply,
  onDuplicate,
  onEdit,
  onDelete,
  onLoadPhases,
  t,
}: {
  tpl: SiteLogTemplateRow;
  isActive: boolean;
  canManage: boolean;
  selectedSectionId: string | null;
  saving: boolean;
  showEdit?: boolean;
  showDelete?: boolean;
  expandablePhases?: boolean;
  duplicateLabel?: string;
  duplicateIcon?: React.ReactNode;
  onApply?: () => void;
  onDuplicate?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onLoadPhases?: (templateId: string) => Promise<{ trade: string; phase_name: string; sort_order: number }[]>;
  t: ReturnType<typeof useT>;
}) {
  const [phasesExpanded, setPhasesExpanded] = React.useState(false);
  const [loadedPhases, setLoadedPhases] = React.useState<
    { trade: string; phase_name: string; sort_order: number }[]
  >([]);
  const [loadingPhases, setLoadingPhases] = React.useState(false);

  async function togglePhases() {
    if (!expandablePhases) return;
    if (!phasesExpanded && loadedPhases.length === 0 && onLoadPhases) {
      setLoadingPhases(true);
      try {
        const phases = await onLoadPhases(tpl.id);
        setLoadedPhases(phases);
      } finally {
        setLoadingPhases(false);
      }
    }
    setPhasesExpanded((prev) => !prev);
  }

  const phaseCount = tpl.phase_count ?? 0;

  return (
    <li
      className={cn(
        "rounded-lg border border-[var(--shell-border-subtle)] p-2.5 text-sm transition-colors",
        isActive && "border-primary/40 bg-primary/5"
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium leading-tight">{tpl.name}</span>
            {isActive ? (
              <Badge className="gap-1 text-[10px]">
                <Check className="size-3" />
                {t("projects.siteLog.templates.active")}
              </Badge>
            ) : null}
          </div>
          {tpl.description ? (
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{tpl.description}</p>
          ) : null}
          {expandablePhases && phaseCount > 0 ? (
            <button
              type="button"
              className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
              onClick={() => void togglePhases()}
              disabled={loadingPhases}
            >
              {t("projects.siteLog.templates.phaseCount", { count: phaseCount })}
              <ChevronDown
                className={cn("size-3 transition-transform", phasesExpanded && "rotate-180")}
                aria-hidden
              />
            </button>
          ) : (
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {t("projects.siteLog.templates.phaseCount", { count: phaseCount })}
            </p>
          )}
          {expandablePhases && phasesExpanded ? (
            <ul className="mt-1.5 space-y-0.5 border-l border-border/60 pl-2.5 text-[11px] text-muted-foreground">
              {loadingPhases ? (
                <>
                  <li><Skeleton className="h-3 w-3/4 rounded-md" /></li>
                  <li><Skeleton className="h-3 w-2/3 rounded-md" /></li>
                </>
              ) : (
                loadedPhases.map((phase, index) => (
                  <li key={`${phase.trade}-${phase.phase_name}-${index}`}>
                    <span className="font-medium text-foreground/80">{phase.trade}</span>
                    {" · "}
                    {phase.phase_name}
                  </li>
                ))
              )}
            </ul>
          ) : null}
        </div>
      </div>
      {canManage ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {selectedSectionId && onApply ? (
            <Button
              type="button"
              size="sm"
              variant={isActive ? "secondary" : "outline"}
              className="h-7 text-xs"
              disabled={saving}
              onClick={onApply}
            >
              {isActive ? t("projects.siteLog.templates.reapply") : t("projects.siteLog.templates.apply")}
            </Button>
          ) : null}
          {onDuplicate ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              disabled={saving}
              onClick={onDuplicate}
            >
              {duplicateIcon ?? <Copy className="size-3" />}
              {duplicateLabel ?? t("projects.siteLog.templates.duplicate")}
            </Button>
          ) : null}
          {showEdit && onEdit ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              disabled={saving}
              onClick={onEdit}
            >
              <Pencil className="size-3" />
              {t("projects.siteLog.templates.edit")}
            </Button>
          ) : null}
          {showDelete && onDelete ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-destructive hover:text-destructive"
              disabled={saving}
              onClick={onDelete}
            >
              <Trash2 className="size-3" />
              {t("projects.siteLog.templates.delete")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function SiteLogTemplatesTab({
  templates,
  selectedSectionId,
  selectedSectionTemplateId,
  canManage = false,
  saving = false,
  onApply,
  onCreate,
  onUpdate,
  onDuplicate,
  onLoadForEdit,
  onSaveSectionAsTemplate,
  onDelete,
}: Props) {
  const t = useT();
  const [catalogOpen, setCatalogOpen] = React.useState(false);
  const [catalogFilter, setCatalogFilter] = React.useState<SiteLogTemplateIndustry | "all">("all");
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editorMode, setEditorMode] = React.useState<"create" | "edit">("create");
  const [editorInitial, setEditorInitial] = React.useState<SiteLogTemplateEditorValues | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<SiteLogTemplateRow | null>(null);

  const catalogTemplates = templates.filter((tpl) => tpl.is_system);
  const customTemplates = templates.filter((tpl) => !tpl.is_system && tpl.tenant_id);

  const filteredCatalog =
    catalogFilter === "all"
      ? catalogTemplates
      : catalogTemplates.filter((tpl) => tpl.industry === catalogFilter);

  const catalogGrouped = groupTemplatesByIndustry(filteredCatalog);
  const catalogIndustries = sortIndustriesForDisplay([...catalogGrouped.keys()]);
  const customGrouped = groupTemplatesByIndustry(customTemplates);
  const customIndustries = sortIndustriesForDisplay([...customGrouped.keys()]);

  function openCreate() {
    setEditorMode("create");
    setEditingId(null);
    setEditorInitial(null);
    setEditorOpen(true);
  }

  async function openEdit(templateId: string) {
    const detail = await onLoadForEdit(templateId);
    setEditorMode("edit");
    setEditingId(templateId);
    setEditorInitial(detail);
    setEditorOpen(true);
  }

  async function handleEditorSave(input: {
    name: string;
    industry: string;
    description?: string | null;
    phases: { trade: string; phase_name: string; sort_order: number }[];
  }) {
    if (editorMode === "edit" && editingId) {
      await onUpdate(editingId, input);
    } else {
      await onCreate(input);
    }
  }

  async function loadTemplatePhases(templateId: string) {
    const detail = await onLoadForEdit(templateId);
    return detail.phases;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
      {!selectedSectionId ? (
        <p className="shrink-0 text-xs text-muted-foreground">
          {t("projects.siteLog.templates.selectSection")}
        </p>
      ) : (
        <p className="shrink-0 text-xs text-muted-foreground">
          {t("projects.siteLog.templates.applyHint")}
        </p>
      )}

      <div
        className={cn(
          "grid min-h-0 flex-1 gap-3 overflow-hidden",
          catalogOpen && "lg:grid-cols-[minmax(260px,320px)_1fr]"
        )}
      >
        {catalogOpen ? (
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-lg border bg-muted/15">
          <div className="shrink-0 border-b px-3 py-2.5">
            <div className="flex items-center gap-2">
              <Library className="size-4 text-[var(--theme-link)]" aria-hidden />
              <div>
                <h3 className="text-sm font-semibold">{t("projects.siteLog.templates.catalogTitle")}</h3>
                <p className="text-[11px] text-muted-foreground">
                  {t("projects.siteLog.templates.catalogDescription")}
                </p>
              </div>
            </div>
          </div>

          <div className="shrink-0 border-b p-2">
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setCatalogFilter("all")}
                className={cn(
                  "rounded-[3px] border px-2 py-0.5 text-[11px] font-medium transition-colors",
                  catalogFilter === "all"
                    ? "border-primary bg-primary/10 text-[var(--theme-link)]"
                    : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                )}
              >
                {t("projects.siteLog.templates.filterAll")}
              </button>
              {SITE_LOG_TEMPLATE_INDUSTRIES.map((key) => {
                const count = catalogTemplates.filter((tpl) => tpl.industry === key).length;
                if (count === 0) return null;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCatalogFilter(key)}
                    className={cn(
                      "rounded-[3px] border px-2 py-0.5 text-[11px] font-medium transition-colors",
                      catalogFilter === key
                        ? "border-primary bg-primary/10 text-[var(--theme-link)]"
                        : "border-border bg-background text-muted-foreground hover:bg-muted/50"
                    )}
                  >
                    {t(`projects.siteLog.templates.industries.${key}`)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-2">
            {catalogIndustries.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("projects.siteLog.templates.emptyCatalog")}</p>
            ) : (
              catalogIndustries.map((industry) => (
                <section key={industry} className="space-y-1.5">
                  <h4 className="px-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t(`projects.siteLog.templates.industries.${industry}`)}
                  </h4>
                  <ul className="space-y-1.5">
                    {(catalogGrouped.get(industry) ?? []).map((tpl) => (
                      <TemplateCard
                        key={tpl.id}
                        tpl={tpl}
                        isActive={false}
                        canManage={canManage}
                        selectedSectionId={selectedSectionId}
                        saving={saving}
                        expandablePhases
                        duplicateLabel={t("projects.siteLog.templates.insert")}
                        duplicateIcon={<Plus className="size-3" />}
                        t={t}
                        onLoadPhases={loadTemplatePhases}
                        onDuplicate={() => void onDuplicate(tpl.id)}
                      />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>
        </aside>
        ) : null}

        <section className="flex min-h-0 flex-col overflow-hidden rounded-lg border">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5">
            <div className="flex items-center gap-2">
              <BookTemplate className="size-4 text-muted-foreground" aria-hidden />
              <div>
                <h3 className="text-sm font-semibold">{t("projects.siteLog.templates.customTitle")}</h3>
                <p className="text-[11px] text-muted-foreground">
                  {t("projects.siteLog.templates.customDescription")}
                </p>
              </div>
            </div>
            {canManage ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={catalogOpen ? "secondary" : "outline"}
                  onClick={() => setCatalogOpen((open) => !open)}
                >
                  <Library className="size-3.5" />
                  {catalogOpen
                    ? t("projects.siteLog.templates.hideCatalog")
                    : t("projects.siteLog.templates.showCatalog")}
                </Button>
                <Button type="button" size="sm" onClick={openCreate}>
                  <Plus className="size-3.5" />
                  {t("projects.siteLog.templates.create")}
                </Button>
              </div>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
            {customTemplates.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed bg-muted/10 px-4 py-10 text-center">
                <BookTemplate className="mb-2 size-8 text-muted-foreground/60" aria-hidden />
                <p className="text-sm text-muted-foreground">{t("projects.siteLog.templates.emptyCustom")}</p>
                {canManage ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("projects.siteLog.templates.emptyCustomHint")}
                  </p>
                ) : null}
              </div>
            ) : (
              customIndustries.map((industry) => (
                <section key={industry} className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t(`projects.siteLog.templates.industries.${industry}`)}
                  </h4>
                  <ul className="space-y-2">
                    {(customGrouped.get(industry) ?? []).map((tpl) => (
                      <TemplateCard
                        key={tpl.id}
                        tpl={tpl}
                        isActive={selectedSectionTemplateId === tpl.id}
                        canManage={canManage}
                        selectedSectionId={selectedSectionId}
                        saving={saving}
                        showEdit
                        showDelete
                        t={t}
                        onApply={
                          selectedSectionId
                            ? () => void onApply(selectedSectionId, tpl.id)
                            : undefined
                        }
                        onDuplicate={() => void onDuplicate(tpl.id)}
                        onEdit={() => void openEdit(tpl.id)}
                        onDelete={() => setDeleteTarget(tpl)}
                      />
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>

          {canManage && selectedSectionId && onSaveSectionAsTemplate ? (
            <div className="shrink-0 border-t bg-muted/10 p-3">
              <p className="text-xs text-muted-foreground">{t("projects.siteLog.templates.saveSectionHint")}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                disabled={saving}
                onClick={() => {
                  const name = window.prompt(t("projects.siteLog.templates.saveSectionPrompt"));
                  if (!name?.trim()) return;
                  void onSaveSectionAsTemplate(name.trim(), "general");
                }}
              >
                {t("projects.siteLog.templates.saveSection")}
              </Button>
            </div>
          ) : null}
        </section>
      </div>

      <SiteLogTemplateEditorDialog
        open={editorOpen}
        mode={editorMode}
        saving={saving}
        initial={editorInitial}
        onOpenChange={setEditorOpen}
        onSave={handleEditorSave}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("projects.siteLog.templates.deleteConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("projects.siteLog.templates.deleteConfirmDescription", {
                name: deleteTarget?.name ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleteTarget && onDelete) void onDelete(deleteTarget.id).then(() => setDeleteTarget(null));
              }}
            >
              {t("projects.siteLog.templates.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
