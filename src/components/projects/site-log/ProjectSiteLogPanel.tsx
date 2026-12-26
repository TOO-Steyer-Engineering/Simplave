"use client";

import * as React from "react";
import { FileImage, Lock, RefreshCw, Upload } from "lucide-react";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { SiteLogPlanViewer } from "./SiteLogPlanViewer";
import { SiteLogSectionConfigDialog } from "./SiteLogSectionConfigDialog";
import { SiteLogEntriesTab, type SiteLogEntryRow, type SiteLogEntryAttachment, type SiteLogEntryAttendee } from "./SiteLogEntriesTab";
import { SiteLogCaptureForm } from "./SiteLogCaptureForm";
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
import {
  applyTemplateToSection,
  createPlanSection,
  createSiteLogTemplate,
  deletePlanSection,
  deleteSiteLogTemplate,
  duplicateSiteLogTemplate,
  getSignedPlanUrl,
  getSiteLogLinkedAppointments,
  getSiteLogTemplateDetail,
  saveSectionAsTemplate,
  updatePlanSection,
  updateSiteLogTemplate,
  updateTradePhaseStatus,
} from "@/app/(main)/dashboard/projects/[projectId]/site-log/actions";
import type { PlanFileKind } from "@/lib/projects/site-log-types";
import type { LinkedAppointment } from "./SiteLogEntriesTab";
import { siteLogSectionLabel } from "@/lib/projects/site-log-section-label";
import type { SiteLogPhaseStatus } from "@/lib/projects/site-log-phase-progress";
import { SiteLogTemplatesTab, type SiteLogTemplateRow } from "./SiteLogTemplatesTab";
import { SiteLogSectionPhasesList } from "./SiteLogSectionPhasesList";
import { SiteLogPanelSkeleton } from "./SiteLogPanelSkeleton";
import { buildSiteLogTradeOptions } from "@/lib/projects/site-log-trade-options";
import { useIsMobile } from "@/hooks/use-mobile";
import { listSiteLogAttendeeOptions } from "@/lib/projects/site-log-attendee-options";
import type { SiteLogAttendeeOption } from "@/lib/projects/site-log-attendee-options";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";

export type SiteLogPanelActionFooter = {
  label: string;
  disabled: boolean;
  saving: boolean;
  onClick: () => void;
};

type Plan = {
  id: string;
  name: string;
  file_path: string;
  kind: PlanFileKind;
  mime_type: string | null;
};

type Section = {
  id: string;
  plan_id: string;
  page: number;
  geometry: { x: number; y: number; w: number; h: number };
  trade: string | null;
  room: string | null;
  label: string | null;
  template_id: string | null;
};

type Phase = {
  id: string;
  section_id: string;
  name: string;
  sort_order: number;
  status: "open" | "in_progress" | "done";
};

type Template = SiteLogTemplateRow;

export type ProjectSiteLogPanelProps = {
  active: boolean;
  projectId: string;
  canRead?: boolean;
  canWrite?: boolean;
  canManagePlan?: boolean;
  /** Baustelle: Plan, Gewerke und Vorlagen liegen dort unter Unterlagen → Pläne. */
  hidePlanTabs?: boolean;
  onActionFooterChange?: (footer: SiteLogPanelActionFooter | null) => void;
};

export function ProjectSiteLogPanel({
  active,
  projectId,
  canRead = true,
  canWrite = false,
  canManagePlan = false,
  hidePlanTabs = false,
  onActionFooterChange,
}: ProjectSiteLogPanelProps) {
  const t = useT();
  const isPhone = useIsMobile();
  const uploadInputRef = React.useRef<HTMLInputElement>(null);
  const [entries, setEntries] = React.useState<SiteLogEntryRow[]>([]);
  const [linkedAppointments, setLinkedAppointments] = React.useState<
    Record<string, LinkedAppointment>
  >({});
  const [entryAttachments, setEntryAttachments] = React.useState<
    Record<string, SiteLogEntryAttachment[]>
  >({});
  const [entryAttendees, setEntryAttendees] = React.useState<
    Record<string, SiteLogEntryAttendee[]>
  >({});
  const [plans, setPlans] = React.useState<Plan[]>([]);
  const [sections, setSections] = React.useState<Section[]>([]);
  const [phases, setPhases] = React.useState<Phase[]>([]);
  const [templates, setTemplates] = React.useState<Template[]>([]);
  const [selectedPlanId, setSelectedPlanId] = React.useState<string | null>(null);
  const [planUrl, setPlanUrl] = React.useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = React.useState<string | null>(null);
  const [sectionDialogOpen, setSectionDialogOpen] = React.useState(false);
  const [replacePlanConfirmOpen, setReplacePlanConfirmOpen] = React.useState(false);
  const [planLockNew, setPlanLockNew] = React.useState(true);
  const planLockPlanRef = React.useRef<string | null>(null);
  const [deleteSectionConfirmOpen, setDeleteSectionConfirmOpen] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [sectionSaving, setSectionSaving] = React.useState(false);
  const [templateSaving, setTemplateSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const loadedRef = React.useRef(false);
  const [activeTab, setActiveTab] = React.useState("capture");
  const [attendeeOptions, setAttendeeOptions] = React.useState<SiteLogAttendeeOption[]>([]);
  const [currentUserId, setCurrentUserId] = React.useState<string | null>(null);
  const captureActionRef = React.useRef<{
    canSubmit: boolean;
    saving: boolean;
    submit: () => void;
  } | null>(null);

  const syncActionFooter = React.useCallback(() => {
    if (!onActionFooterChange) return;
    if (activeTab !== "capture" || !canWrite) {
      onActionFooterChange(null);
      return;
    }
    const action = captureActionRef.current;
    if (!action) {
      onActionFooterChange(null);
      return;
    }
    onActionFooterChange({
      label: t("projects.siteLog.entries.addNow"),
      disabled: !action.canSubmit || action.saving,
      saving: action.saving,
      onClick: action.submit,
    });
  }, [activeTab, canWrite, onActionFooterChange, t]);

  React.useEffect(() => {
    syncActionFooter();
  }, [syncActionFooter]);

  React.useEffect(() => {
    if (!active) onActionFooterChange?.(null);
  }, [active, onActionFooterChange]);

  React.useEffect(() => {
    if (isPhone && activeTab === "templates") setActiveTab("plan");
  }, [isPhone, activeTab]);

  const loadData = React.useCallback(async () => {
    if (!active || !canRead) return;
    setLoading(true);
    const supabase = createSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    setCurrentUserId(user?.id ?? null);

    const { data: projectRow } = await supabase
      .from("projects")
      .select("tenant_id")
      .eq("id", projectId)
      .maybeSingle();

    if (projectRow?.tenant_id) {
      try {
        const options = await listSiteLogAttendeeOptions(
          supabase,
          projectRow.tenant_id as string,
          projectId
        );
        setAttendeeOptions(options);
      } catch {
        setAttendeeOptions([]);
      }
    } else {
      setAttendeeOptions([]);
    }

    const [eRes, pRes, sRes, phRes, tRes] = await Promise.all([
      supabase
        .from("project_site_log_entries")
        .select(
          "id, log_date, occurred_at, category, trade, weather, events, important_factors, unforeseen_factors, appointment_event_id, created_by"
        )
        .eq("project_id", projectId)
        .order("occurred_at", { ascending: false }),
      supabase
        .from("project_plans")
        .select("id, name, file_path, kind, mime_type")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false }),
      supabase.from("project_plan_sections").select("*"),
      supabase.from("project_trade_phases").select("*").order("sort_order"),
      supabase
        .from("site_log_templates")
        .select("id, name, industry, tenant_id, description, is_system, site_log_template_phases(count)"),
    ]);
    const entryList = (eRes.data ?? []) as SiteLogEntryRow[];
    setEntries(entryList);
    const links = await getSiteLogLinkedAppointments(entryList.map((e) => e.id));
    setLinkedAppointments(links);

    const entryIds = entryList.map((e) => e.id);
    if (entryIds.length > 0) {
      const { data: attachmentRows } = await supabase
        .from("project_site_log_entry_attachments")
        .select("id, entry_id, file_name, mime_type, file_path, storage_bucket")
        .in("entry_id", entryIds);
      const byEntry: Record<string, SiteLogEntryAttachment[]> = {};
      await Promise.all(
        (attachmentRows ?? []).map(async (row) => {
          const att: SiteLogEntryAttachment = {
            id: row.id as string,
            entry_id: row.entry_id as string,
            file_name: row.file_name as string,
            mime_type: row.mime_type as string,
            preview_url: null,
          };
          if (att.mime_type.startsWith("image/")) {
            const { data: signed } = await supabase.storage
              .from(row.storage_bucket as string)
              .createSignedUrl(row.file_path as string, 3600);
            att.preview_url = signed?.signedUrl ?? null;
          }
          if (!byEntry[att.entry_id]) byEntry[att.entry_id] = [];
          byEntry[att.entry_id].push(att);
        })
      );
      setEntryAttachments(byEntry);

      const { data: attendeeRows } = await supabase
        .from("project_site_log_entry_attendees")
        .select("id, entry_id, user_id, display_name")
        .in("entry_id", entryIds);
      const byAttendeeEntry: Record<string, SiteLogEntryAttendee[]> = {};
      for (const row of attendeeRows ?? []) {
        const attendee: SiteLogEntryAttendee = {
          id: row.id as string,
          entry_id: row.entry_id as string,
          user_id: row.user_id as string | null,
          display_name: row.display_name as string,
        };
        if (!byAttendeeEntry[attendee.entry_id]) byAttendeeEntry[attendee.entry_id] = [];
        byAttendeeEntry[attendee.entry_id].push(attendee);
      }
      setEntryAttendees(byAttendeeEntry);
    } else {
      setEntryAttachments({});
      setEntryAttendees({});
    }
    const planList = (pRes.data ?? []) as Plan[];
    setPlans(planList);
    setSections((sRes.data ?? []) as Section[]);
    setPhases((phRes.data ?? []) as Phase[]);
    setTemplates(
      (tRes.data ?? []).map((row) => {
        const phases = row.site_log_template_phases as { count: number }[] | null;
        return {
          id: row.id as string,
          name: row.name as string,
          industry: row.industry as string,
          tenant_id: row.tenant_id as string | null,
          description: row.description as string | null,
          is_system: row.is_system as boolean,
          phase_count: phases?.[0]?.count ?? 0,
        };
      })
    );
    setSelectedPlanId((prev) => prev ?? planList[0]?.id ?? null);
    setLoading(false);
    loadedRef.current = true;
  }, [active, canRead, projectId]);

  React.useEffect(() => {
    if (active && !loadedRef.current) void loadData();
  }, [active, loadData]);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? null;
  const planSections = sections.filter((s) => s.plan_id === selectedPlanId);
  const selectedSection = planSections.find((s) => s.id === selectedSectionId) ?? null;

  React.useEffect(() => {
    if (!selectedPlanId || planLockPlanRef.current === selectedPlanId) return;
    planLockPlanRef.current = selectedPlanId;
    setPlanLockNew(planSections.length > 0);
  }, [selectedPlanId, planSections.length]);
  const selectedSectionIndex = selectedSection
    ? planSections.findIndex((s) => s.id === selectedSection.id)
    : 0;

  const tradeOptions = React.useMemo(
    () => buildSiteLogTradeOptions(sections, phases, t),
    [sections, phases, t]
  );

  const phasesBySectionId = React.useMemo(() => {
    const map: Record<string, { id: string; name: string; status: Phase["status"] }[]> = {};
    for (const phase of phases) {
      if (!map[phase.section_id]) map[phase.section_id] = [];
      map[phase.section_id].push({
        id: phase.id,
        name: phase.name,
        status: phase.status,
      });
    }
    return map;
  }, [phases]);

  async function handlePhaseStatusChange(phaseId: string, status: SiteLogPhaseStatus) {
    await updateTradePhaseStatus(projectId, phaseId, status);
    await loadData();
  }

  function formatSectionCount(count: number) {
    if (count === 0) return t("projects.siteLog.plan.sectionCountNone");
    if (count === 1) return t("projects.siteLog.plan.sectionCountOne");
    return t("projects.siteLog.plan.sectionCount", { count });
  }

  React.useEffect(() => {
    if (!selectedPlan) {
      setPlanUrl(null);
      return;
    }
    void getSignedPlanUrl(selectedPlan.file_path).then(setPlanUrl).catch(() => setPlanUrl(null));
  }, [selectedPlan]);

  async function uploadPlanFile(file: File, replacePlanId?: string | null) {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("name", file.name);
      if (replacePlanId) fd.append("replacePlanId", replacePlanId);
      await fetch(`/dashboard/projects/${projectId}/site-log/plans/upload`, {
        method: "POST",
        body: fd,
      });
      await loadData();
    } finally {
      setUploading(false);
    }
  }

  function openUploadPicker(replace = false) {
    if (!uploadInputRef.current) return;
    uploadInputRef.current.dataset.replace = replace ? "1" : "0";
    uploadInputRef.current.click();
  }

  async function handlePlanUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const replace = e.target.dataset.replace === "1";
    await uploadPlanFile(file, replace ? selectedPlanId : null);
    e.target.value = "";
    delete e.target.dataset.replace;
  }

  function openSectionConfig(sectionId: string) {
    setSelectedSectionId(sectionId);
    setSectionDialogOpen(true);
  }

  async function handleAddSection(geometry: { x: number; y: number; w: number; h: number }) {
    if (!selectedPlanId) return;
    const sectionId = await createPlanSection(projectId, selectedPlanId, { geometry });
    await loadData();
    if (sectionId) openSectionConfig(sectionId);
  }

  async function handleUpdateSectionGeometry(
    sectionId: string,
    geometry: { x: number; y: number; w: number; h: number }
  ) {
    await updatePlanSection(projectId, sectionId, { geometry });
    await loadData();
  }

  async function handleSaveSection(input: { label: string; room: string; trade: string }) {
    if (!selectedSectionId) return;
    setSectionSaving(true);
    try {
      await updatePlanSection(projectId, selectedSectionId, {
        label: input.label || null,
        room: input.room || null,
        trade: input.trade || null,
      });
      await loadData();
    } finally {
      setSectionSaving(false);
    }
  }

  async function handleDeleteSection() {
    if (!selectedSectionId) return;
    setSectionSaving(true);
    try {
      await deletePlanSection(projectId, selectedSectionId);
      setSelectedSectionId(null);
      await loadData();
    } finally {
      setSectionSaving(false);
    }
  }

  async function handleApplyTemplate(sectionId: string, templateId: string) {
    setTemplateSaving(true);
    try {
      await applyTemplateToSection(projectId, sectionId, templateId);
      setSelectedSectionId(sectionId);
      await loadData();
    } finally {
      setTemplateSaving(false);
    }
  }

  async function handleCreateTemplate(input: {
    name: string;
    industry: string;
    description?: string | null;
    phases: { trade: string; phase_name: string; sort_order: number }[];
  }) {
    setTemplateSaving(true);
    try {
      await createSiteLogTemplate(projectId, input);
      await loadData();
    } finally {
      setTemplateSaving(false);
    }
  }

  async function handleUpdateTemplate(
    templateId: string,
    input: {
      name: string;
      industry: string;
      description?: string | null;
      phases: { trade: string; phase_name: string; sort_order: number }[];
    }
  ) {
    setTemplateSaving(true);
    try {
      await updateSiteLogTemplate(projectId, templateId, input);
      await loadData();
    } finally {
      setTemplateSaving(false);
    }
  }

  async function handleDuplicateTemplate(templateId: string) {
    setTemplateSaving(true);
    try {
      await duplicateSiteLogTemplate(projectId, templateId);
      await loadData();
    } finally {
      setTemplateSaving(false);
    }
  }

  async function handleLoadTemplateForEdit(templateId: string) {
    const detail = await getSiteLogTemplateDetail(projectId, templateId);
    return {
      id: detail.id as string,
      name: detail.name as string,
      industry: detail.industry as string,
      description: detail.description as string | null,
      phases: (detail.phases ?? []).map((p) => ({
        trade: p.trade as string,
        phase_name: p.phase_name as string,
        sort_order: p.sort_order as number,
      })),
    };
  }

  async function handleSaveSectionAsTemplate(name: string, industry: string) {
    if (!selectedSectionId) return;
    setTemplateSaving(true);
    try {
      await saveSectionAsTemplate(projectId, selectedSectionId, name, industry);
      await loadData();
    } finally {
      setTemplateSaving(false);
    }
  }

  async function handleDeleteTemplate(templateId: string) {
    setTemplateSaving(true);
    try {
      await deleteSiteLogTemplate(projectId, templateId);
      await loadData();
    } finally {
      setTemplateSaving(false);
    }
  }

  if (!canRead || !active) return null;

  const initialLoading = loading && !loadedRef.current;

  const tabPaneClass =
    "mt-4 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden";

  if (initialLoading) {
    return <SiteLogPanelSkeleton showTemplatesTab={!isPhone} />;
  }

  return (
    <>
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*,.pdf,.dwg,.dgn"
        className="sr-only"
        onChange={(e) => void handlePlanUpload(e)}
      />

      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        defaultValue="capture"
        className="flex min-h-0 w-full flex-1 flex-col"
      >
        <TabsList className="w-full shrink-0 justify-start">
          <TabsTrigger value="capture">{t("projects.siteLog.tabs.capture")}</TabsTrigger>
          <TabsTrigger value="entries">{t("projects.siteLog.tabs.entries")}</TabsTrigger>
          {!hidePlanTabs ? (
            <>
              <TabsTrigger value="plan">{t("projects.siteLog.tabs.plan")}</TabsTrigger>
              <TabsTrigger value="phases">{t("projects.siteLog.tabs.phases")}</TabsTrigger>
            </>
          ) : null}
          {!isPhone && !hidePlanTabs ? (
            <TabsTrigger value="templates">{t("projects.siteLog.tabs.templates")}</TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent value="capture" keepMounted className={tabPaneClass}>
          {canWrite ? (
            <SiteLogCaptureForm
              projectId={projectId}
              tradeOptions={tradeOptions}
              attendeeOptions={attendeeOptions}
              currentUserId={currentUserId}
              onSaved={loadData}
              onActionStateChange={(state) => {
                captureActionRef.current = state;
                syncActionFooter();
              }}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{t("projects.siteLog.entries.readOnly")}</p>
          )}
        </TabsContent>

        <TabsContent value="entries" keepMounted className={tabPaneClass}>
          <SiteLogEntriesTab
            projectId={projectId}
            entries={entries}
            linkedAppointments={linkedAppointments}
            attachmentsByEntryId={entryAttachments}
            attendeesByEntryId={entryAttendees}
            canWrite={canWrite}
            loading={loading}
            onRefresh={loadData}
          />
        </TabsContent>

        <TabsContent value="plan" keepMounted className={tabPaneClass}>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            {canManagePlan ? (
              selectedPlan ? (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-background ring-1 ring-border/60">
                      <FileImage className="size-4 text-muted-foreground" aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{selectedPlan.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {t(`projects.siteLog.plan.kind.${selectedPlan.kind}`)} ·{" "}
                        {formatSectionCount(planSections.length)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Toggle
                      variant="outline"
                      size="sm"
                      pressed={planLockNew}
                      onPressedChange={setPlanLockNew}
                      aria-label={t("projects.siteLog.plan.toolbar.lockNew")}
                    >
                      <Lock className="size-4" aria-hidden />
                      {t("projects.siteLog.plan.toolbar.lockNew")}
                    </Toggle>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploading}
                      onClick={() => setReplacePlanConfirmOpen(true)}
                    >
                      <RefreshCw className={uploading ? "size-4 animate-spin" : "size-4"} aria-hidden />
                      {t("projects.siteLog.plan.replacePlan")}
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  role="button"
                  tabIndex={0}
                  aria-disabled={uploading}
                  onClick={() => !uploading && openUploadPicker(false)}
                  onKeyDown={(e) => {
                    if (uploading) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openUploadPicker(false);
                    }
                  }}
                  className="flex shrink-0 cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-muted-foreground/30 bg-muted/10 px-4 py-8 text-center transition-colors hover:border-primary/40 hover:bg-muted/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-disabled:pointer-events-none aria-disabled:opacity-50"
                >
                  <Upload className="size-8 text-muted-foreground" aria-hidden />
                  <div>
                    <p className="text-sm font-medium">{t("projects.siteLog.plan.uploadTitle")}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("projects.siteLog.plan.uploadHint")}
                    </p>
                  </div>
                  <span className="inline-flex h-8 items-center rounded-lg bg-secondary px-3 text-sm font-medium text-secondary-foreground">
                    {t("projects.siteLog.plan.chooseFile")}
                  </span>
                </div>
              )
            ) : null}

            {plans.length > 1 ? (
              <select
                className="shrink-0 rounded-lg border bg-background px-2.5 py-1.5 text-sm"
                value={selectedPlanId ?? ""}
                onChange={(e) => setSelectedPlanId(e.target.value)}
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            ) : null}

            <div className={cn("min-h-0 flex-1", isPhone ? "overflow-hidden" : "overflow-auto")}>
              {selectedPlan ? (
                <SiteLogPlanViewer
                  signedUrl={planUrl}
                  kind={selectedPlan.kind}
                  mimeType={selectedPlan.mime_type}
                  sections={planSections}
                  selectedSectionId={selectedSectionId}
                  canEdit={canManagePlan}
                  quickView={isPhone}
                  lockNew={planLockNew}
                  onLockNewChange={setPlanLockNew}
                  templates={templates}
                  phasesBySectionId={phasesBySectionId}
                  canWritePhases={canWrite}
                  onPhaseStatusChange={(phaseId, status) => void handlePhaseStatusChange(phaseId, status)}
                  onSelectSection={setSelectedSectionId}
                  onAddSection={(g) => void handleAddSection(g)}
                  onUpdateSectionGeometry={(id, g) => void handleUpdateSectionGeometry(id, g)}
                  onConfigureSection={openSectionConfig}
                  onDeleteSection={() => setDeleteSectionConfirmOpen(true)}
                  onApplyTemplate={(sectionId, templateId) =>
                    void handleApplyTemplate(sectionId, templateId)
                  }
                />
              ) : (
                <p className="text-sm text-muted-foreground">{t("projects.siteLog.plan.noPlan")}</p>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="phases" keepMounted className={tabPaneClass}>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
          {planSections.map((section, sectionIndex) => {
            const sectionPhases = phasesBySectionId[section.id] ?? [];
            return (
              <div key={section.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-3">
                <SiteLogSectionPhasesList
                  sectionLabel={siteLogSectionLabel(section, t, sectionIndex)}
                  phases={sectionPhases}
                  canWrite={canWrite}
                  onPhaseStatusChange={(phaseId, status) =>
                    void handlePhaseStatusChange(phaseId, status)
                  }
                />
              </div>
            );
          })}
          </div>
        </TabsContent>

        {!isPhone ? (
          <TabsContent value="templates" keepMounted className={tabPaneClass}>
            <SiteLogTemplatesTab
            templates={templates}
            selectedSectionId={selectedSectionId}
            selectedSectionTemplateId={selectedSection?.template_id}
            canManage={canManagePlan}
            saving={templateSaving}
            onApply={handleApplyTemplate}
            onCreate={handleCreateTemplate}
            onUpdate={handleUpdateTemplate}
            onDuplicate={handleDuplicateTemplate}
            onLoadForEdit={handleLoadTemplateForEdit}
            onSaveSectionAsTemplate={handleSaveSectionAsTemplate}
            onDelete={handleDeleteTemplate}
          />
          </TabsContent>
        ) : null}
      </Tabs>

      {canRead ? (
        <div className="mt-3 shrink-0">
          <EntityNotesPanel entityType="site_log" entityId={projectId} canWrite={canWrite} />
        </div>
      ) : null}

      <SiteLogSectionConfigDialog
        open={sectionDialogOpen}
        section={selectedSection}
        sectionIndex={selectedSectionIndex}
        saving={sectionSaving}
        onOpenChange={setSectionDialogOpen}
        onSave={handleSaveSection}
        onDelete={handleDeleteSection}
      />

      <AlertDialog open={deleteSectionConfirmOpen} onOpenChange={setDeleteSectionConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("projects.siteLog.plan.sectionConfig.deleteConfirmTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("projects.siteLog.plan.sectionConfig.deleteConfirmDescription")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                void handleDeleteSection().then(() => setDeleteSectionConfirmOpen(false))
              }
            >
              {t("projects.siteLog.plan.sectionConfig.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={replacePlanConfirmOpen} onOpenChange={setReplacePlanConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("projects.siteLog.plan.replaceConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("projects.siteLog.plan.replaceConfirmDescription", {
                count: planSections.length,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setReplacePlanConfirmOpen(false);
                openUploadPicker(true);
              }}
            >
              {t("projects.siteLog.plan.replacePlan")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
