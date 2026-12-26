"use client";
import { NativeSelect } from "@/components/ui/native-select";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  deriveFinanceSteeringOrgPresetGovernanceState,
  type FinanceSteeringOrgPresetGovernanceUiState,
} from "@/lib/finance/finance-steering-org-preset-governance";
import {
  sortFinanceSteeringOrgPresetRows,
  type FinanceSteeringOrgPresetRowDTO,
} from "@/lib/finance/finance-steering-org-presets";
import type { FinanceSteeringOrgPresetScope } from "@/lib/finance/finance-steering-org-preset-templates";
import { FINANCE_STEERING_STARTER_PRESETS } from "@/lib/finance/finance-steering-saved-view-presets";
import type { FinanceSteeringSavedViewRowDTO } from "@/lib/finance/finance-steering-saved-views";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import type { FinanceSteeringSingleViewFiltersLabels } from "./FinanceSteeringSingleViewFiltersSection";
import {
  steeringPresetMetaChipClass,
  steeringViewsTabLabel,
} from "./finance-steering-preset-chips";

export type FinanceSteeringSavedViewsPresetTab = "starter" | "personal" | "org";

type Props = {
  defaultTab: FinanceSteeringSavedViewsPresetTab;
  labels: FinanceSteeringSingleViewFiltersLabels;
  t: (key: string, vars?: Record<string, string>) => string;
  fmt: { date: (iso: string) => string };
  pending: boolean;
  applyingViewId: string | null;
  saving: boolean;
  orgSaving: boolean;
  installingTemplates: boolean;
  showSave: boolean;
  setShowSave: (open: boolean) => void;
  showOrgSave: boolean;
  setShowOrgSave: (open: boolean) => void;
  saveName: string;
  setSaveName: (name: string) => void;
  orgSaveName: string;
  setOrgSaveName: (name: string) => void;
  orgSaveScope: FinanceSteeringOrgPresetScope;
  setOrgSaveScope: (scope: FinanceSteeringOrgPresetScope) => void;
  updateTargetId: string;
  setUpdateTargetId: (id: string) => void;
  savedViews: FinanceSteeringSavedViewRowDTO[];
  orgPresets: FinanceSteeringOrgPresetRowDTO[];
  orgPresetCaps: {
    canCreateTenant: boolean;
    canCreateTeam: boolean;
    canManageRecommended: boolean;
    canInstallTemplates: boolean;
  };
  showOrgGovernancePanel: boolean;
  includeOrgTab?: boolean;
  recommendedOrgActive: FinanceSteeringOrgPresetRowDTO[];
  tenantOrgListed: FinanceSteeringOrgPresetRowDTO[];
  teamOrgListed: FinanceSteeringOrgPresetRowDTO[];
  archivedOrgPresets: FinanceSteeringOrgPresetRowDTO[];
  activeOrgCount: number;
  isStarterPresetActive: (presetQuery: FinanceSteeringSingleViewQuery) => boolean;
  isSavedViewQueryActive: (querySignature: string) => boolean;
  applyStarterPreset: (def: (typeof FINANCE_STEERING_STARTER_PRESETS)[number]) => void;
  applyOrgPreset: (row: FinanceSteeringOrgPresetRowDTO) => void;
  applySavedView: (row: FinanceSteeringSavedViewRowDTO) => void;
  onSaveNew: () => void | Promise<void>;
  onSaveOrgPreset: () => void | Promise<void>;
  onInstallTemplates: () => void | Promise<void>;
  requestOverwrite: () => void;
  openRename: (row: FinanceSteeringSavedViewRowDTO) => void;
  setDeleteTarget: (row: FinanceSteeringSavedViewRowDTO) => void;
  canArchiveOrgRow: (row: FinanceSteeringOrgPresetRowDTO) => boolean;
  runToggleRecommend: (row: FinanceSteeringOrgPresetRowDTO, next: boolean) => void;
  runArchiveOrg: (row: FinanceSteeringOrgPresetRowDTO) => void;
  runUnarchiveOrg: (row: FinanceSteeringOrgPresetRowDTO) => void;
  runToggleArchiveCandidate: (row: FinanceSteeringOrgPresetRowDTO, next: boolean) => void;
};

function financeSteeringGovernanceStateText(
  g: FinanceSteeringSingleViewFiltersLabels["governance"],
  state: FinanceSteeringOrgPresetGovernanceUiState
): string {
  switch (state) {
    case "archived":
      return g.stateArchived;
    case "archive_candidate":
      return g.stateArchiveCandidate;
    case "recommended_active":
      return g.stateRecommendedActive;
    case "recommended_unused":
      return g.stateRecommendedUnused;
    case "rarely_used_hint":
      return g.stateRareHint;
    default:
      return g.stateActive;
  }
}

function PresetTabPanel({
  hint,
  children,
}: {
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="ui-section-muted rounded-[5px] p-2.5">
      {hint ? (
        <p className="mb-2 text-[10px] leading-snug ui-text-muted">{hint}</p>
      ) : null}
      {children}
    </div>
  );
}

function SteeringPresetButton({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant={active ? "default" : "outline"}
      size="sm"
      disabled={disabled}
      aria-current={active ? "true" : undefined}
      onClick={onClick}
      className="h-7 shrink-0"
    >
      {children}
    </Button>
  );
}

function OrgPresetRowActions({
  row,
  labels,
  orgPresetCaps,
  applyingViewId,
  canArchiveOrgRow,
  runToggleRecommend,
  runArchiveOrg,
}: Pick<
  Props,
  | "labels"
  | "orgPresetCaps"
  | "applyingViewId"
  | "canArchiveOrgRow"
  | "runToggleRecommend"
  | "runArchiveOrg"
> & { row: FinanceSteeringOrgPresetRowDTO }) {
  return (
    <>
      {row.isRecommended ? (
        <span className={steeringPresetMetaChipClass()}>{labels.savedViews.orgBadgeRecommended}</span>
      ) : null}
      <span className={steeringPresetMetaChipClass()}>
        {row.scope === "tenant" ? labels.savedViews.orgBadgeTenant : labels.savedViews.orgBadgeTeam}
      </span>
      {orgPresetCaps.canManageRecommended ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7"
          disabled={Boolean(applyingViewId)}
          onClick={() => runToggleRecommend(row, !row.isRecommended)}
        >
          {row.isRecommended ? labels.savedViews.recommendOff : labels.savedViews.recommendOn}
        </Button>
      ) : null}
      {canArchiveOrgRow(row) ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-destructive hover:text-destructive"
          disabled={Boolean(applyingViewId)}
          onClick={() => runArchiveOrg(row)}
        >
          {labels.savedViews.archiveOrg}
        </Button>
      ) : null}
    </>
  );
}

export function FinanceSteeringSavedViewsPresetTabs({
  defaultTab,
  labels,
  t,
  fmt,
  pending,
  applyingViewId,
  saving,
  orgSaving,
  installingTemplates,
  showSave,
  setShowSave,
  showOrgSave,
  setShowOrgSave,
  saveName,
  setSaveName,
  orgSaveName,
  setOrgSaveName,
  orgSaveScope,
  setOrgSaveScope,
  updateTargetId,
  setUpdateTargetId,
  savedViews,
  orgPresets,
  orgPresetCaps,
  showOrgGovernancePanel,
  includeOrgTab = true,
  recommendedOrgActive,
  tenantOrgListed,
  teamOrgListed,
  archivedOrgPresets,
  activeOrgCount,
  isStarterPresetActive,
  isSavedViewQueryActive,
  applyStarterPreset,
  applyOrgPreset,
  applySavedView,
  onSaveNew,
  onSaveOrgPreset,
  onInstallTemplates,
  requestOverwrite,
  openRename,
  setDeleteTarget,
  canArchiveOrgRow,
  runToggleRecommend,
  runArchiveOrg,
  runUnarchiveOrg,
  runToggleArchiveCandidate,
}: Props) {
  const resolvedTab =
    includeOrgTab || defaultTab !== "org" ? defaultTab : "personal";
  return (
    <Tabs key={resolvedTab} defaultValue={resolvedTab} className="mt-3 gap-3">
      <TabsList className="h-auto w-full max-w-full flex-wrap justify-start">
        <TabsTrigger value="starter" className="text-xs" data-testid="finance-steering-saved-views-tab-starter">
          {steeringViewsTabLabel(labels.savedViews.starterTitle, FINANCE_STEERING_STARTER_PRESETS.length)}
        </TabsTrigger>
        <TabsTrigger value="personal" className="text-xs" data-testid="finance-steering-saved-views-tab-personal">
          {steeringViewsTabLabel(labels.savedViews.personalTitle, savedViews.length)}
        </TabsTrigger>
        {includeOrgTab ? (
          <TabsTrigger value="org" className="text-xs" data-testid="finance-steering-saved-views-tab-org">
            {steeringViewsTabLabel(labels.savedViews.orgSectionTitle, activeOrgCount)}
          </TabsTrigger>
        ) : null}
      </TabsList>

      <TabsContent value="starter" className="mt-0 outline-none">
        <PresetTabPanel hint={labels.savedViews.starterSectionHint}>
          <div className="flex flex-wrap items-center gap-1.5">
            {FINANCE_STEERING_STARTER_PRESETS.map((p) => {
              const active = isStarterPresetActive(p.query);
              return (
                <SteeringPresetButton
                  key={p.id}
                  active={active}
                  disabled={pending || Boolean(applyingViewId)}
                  onClick={() => applyStarterPreset(p)}
                >
                  {t(p.labelKey)}
                </SteeringPresetButton>
              );
            })}
          </div>
        </PresetTabPanel>
      </TabsContent>

      <TabsContent value="personal" className="mt-0 outline-none">
        <PresetTabPanel hint={labels.savedViews.personalSectionHint}>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" variant="outline" size="sm" className="h-7" onClick={() => setShowSave(true)}>
              {labels.savedViews.saveButton}
            </Button>
            {savedViews.length === 0 ? (
              <span className="inline-flex h-7 items-center text-xs ui-text-muted">
                {labels.savedViews.emptyPersonal}
              </span>
            ) : (
              savedViews.map((v) => {
                const active = isSavedViewQueryActive(v.querySignature);
                return (
                  <div key={v.id} className="flex max-w-full flex-wrap items-center gap-1">
                    <SteeringPresetButton
                      active={active}
                      disabled={pending || Boolean(applyingViewId)}
                      onClick={() => applySavedView(v)}
                    >
                      {applyingViewId === v.id ? labels.savedViews.applyingLabel : v.name}
                    </SteeringPresetButton>
                    {v.usageApplyCount > 0 ? (
                      <span className={steeringPresetMetaChipClass()}>
                        {t("finance.steeringSingleView.governance.personalApplyCountHint", {
                          count: String(v.usageApplyCount),
                        })}
                      </span>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7"
                      title={labels.savedViews.renameButton}
                      aria-label={`${labels.savedViews.renameActionLabel}: ${v.name}`}
                      disabled={Boolean(applyingViewId)}
                      onClick={() => openRename(v)}
                    >
                      {labels.savedViews.renameActionLabel}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-destructive hover:text-destructive"
                      aria-label={`${labels.savedViews.deleteActionLabel}: ${v.name}`}
                      disabled={Boolean(applyingViewId)}
                      onClick={() => setDeleteTarget(v)}
                    >
                      {labels.savedViews.deleteActionLabel}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
          {savedViews.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <div>
                <label
                  className="block text-[10px] ui-text-muted"
                  htmlFor="finance-steering-sv-update-target"
                >
                  {labels.savedViews.updateLabel}
                </label>
                <NativeSelect
                  id="finance-steering-sv-update-target"
                  value={updateTargetId}
                  onChange={(e) => setUpdateTargetId(e.target.value)}
                  className="mt-0.5 min-w-[10rem] ui-input-compact text-xs"
                >
                  <option value="">—</option>
                  {savedViews.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={saving || !updateTargetId || pending || Boolean(applyingViewId)}
                onClick={() => requestOverwrite()}
              >
                {labels.savedViews.updateButton}
              </Button>
            </div>
          ) : null}
          {showSave ? (
            <div className="ui-section-muted mt-3 flex flex-wrap items-end gap-2 rounded-[5px] p-2">
              <div className="min-w-[12rem] flex-1">
                <label className="block text-[10px] ui-text-muted" htmlFor="finance-steering-sv-save-name">
                  {labels.savedViews.savePlaceholder}
                </label>
                <input
                  id="finance-steering-sv-save-name"
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="mt-0.5 w-full ui-input-compact text-sm"
                  maxLength={120}
                />
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={saving || !saveName.trim() || Boolean(applyingViewId)}
                onClick={() => void onSaveNew()}
              >
                {saving ? labels.savedViews.saveSubmitting : labels.savedViews.saveSubmit}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowSave(false);
                  setSaveName("");
                }}
              >
                {labels.savedViews.saveCancel}
              </Button>
            </div>
          ) : null}
        </PresetTabPanel>
      </TabsContent>

      {includeOrgTab ? (
      <TabsContent value="org" className="mt-0 outline-none">
        <PresetTabPanel>
          {recommendedOrgActive.length > 0 ? (
            <div className="ui-theme-hint-panel mb-2 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="inline-flex h-7 shrink-0 items-center font-semibold ui-text-strong">
                  {labels.a7.orgRecommendedHeading}
                </span>
                {recommendedOrgActive.map((row) => {
                  const active = isSavedViewQueryActive(row.querySignature);
                  return (
                    <SteeringPresetButton
                      key={row.id}
                      active={active}
                      disabled={pending || Boolean(applyingViewId)}
                      onClick={() => applyOrgPreset(row)}
                    >
                      {applyingViewId === row.id ? labels.savedViews.applyingLabel : row.name}
                    </SteeringPresetButton>
                  );
                })}
              </div>
              <p className="text-[10px] leading-snug ui-text-muted">{labels.a7.orgRecommendedSubline}</p>
              {recommendedOrgActive.length > 1 ? (
                <p className="text-[9px] leading-snug ui-text-faint">{labels.a8.recommendedOrderHint}</p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-1.5">
            {(orgPresetCaps.canCreateTenant || orgPresetCaps.canCreateTeam) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7"
                onClick={() => {
                  setShowOrgSave(true);
                  if (orgPresetCaps.canCreateTenant && !orgPresetCaps.canCreateTeam) {
                    setOrgSaveScope("tenant");
                  } else if (!orgPresetCaps.canCreateTenant && orgPresetCaps.canCreateTeam) {
                    setOrgSaveScope("team");
                  }
                }}
              >
                {labels.savedViews.saveAsOrgOpen}
              </Button>
            )}
            {orgPresetCaps.canInstallTemplates ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7"
                disabled={installingTemplates || Boolean(applyingViewId)}
                onClick={() => void onInstallTemplates()}
              >
                {installingTemplates
                  ? labels.savedViews.installTemplatesSubmitting
                  : labels.savedViews.installTemplates}
              </Button>
            ) : null}
          </div>

          {tenantOrgListed.length === 0 && teamOrgListed.length === 0 ? (
            <p className="mt-2 text-xs ui-text-muted">{labels.savedViews.emptyOrgActive}</p>
          ) : (
            <div className="mt-2 space-y-2">
              {tenantOrgListed.length > 0 ? (
                <div>
                  <p className="text-[10px] font-medium ui-text-muted">
                    {labels.savedViews.orgTenantSubtitle}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {tenantOrgListed.map((row) => {
                      const active = isSavedViewQueryActive(row.querySignature);
                      return (
                        <div key={row.id} className="flex max-w-full flex-wrap items-center gap-1">
                          <SteeringPresetButton
                            active={active}
                            disabled={pending || Boolean(applyingViewId)}
                            onClick={() => applyOrgPreset(row)}
                          >
                            {applyingViewId === row.id ? labels.savedViews.applyingLabel : row.name}
                          </SteeringPresetButton>
                          <OrgPresetRowActions
                            row={row}
                            labels={labels}
                            orgPresetCaps={orgPresetCaps}
                            applyingViewId={applyingViewId}
                            canArchiveOrgRow={canArchiveOrgRow}
                            runToggleRecommend={runToggleRecommend}
                            runArchiveOrg={runArchiveOrg}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
              {teamOrgListed.length > 0 ? (
                <div>
                  <p className="text-[10px] font-medium ui-text-muted">
                    {labels.savedViews.orgTeamSubtitle}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {teamOrgListed.map((row) => {
                      const active = isSavedViewQueryActive(row.querySignature);
                      return (
                        <div key={row.id} className="flex max-w-full flex-wrap items-center gap-1">
                          <SteeringPresetButton
                            active={active}
                            disabled={pending || Boolean(applyingViewId)}
                            onClick={() => applyOrgPreset(row)}
                          >
                            {applyingViewId === row.id ? labels.savedViews.applyingLabel : row.name}
                          </SteeringPresetButton>
                          <OrgPresetRowActions
                            row={row}
                            labels={labels}
                            orgPresetCaps={orgPresetCaps}
                            applyingViewId={applyingViewId}
                            canArchiveOrgRow={canArchiveOrgRow}
                            runToggleRecommend={runToggleRecommend}
                            runArchiveOrg={runArchiveOrg}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {archivedOrgPresets.length > 0 ? (
            <details className="mt-2 rounded-[5px] border border-dashed border-input p-2">
              <summary className="cursor-pointer text-[10px] font-medium ui-text-muted">
                {labels.savedViews.orgBadgeArchived} ({archivedOrgPresets.length})
              </summary>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {archivedOrgPresets.map((row) => (
                  <div key={row.id} className="flex flex-wrap items-center gap-1">
                    <span className={steeringPresetMetaChipClass()}>{row.name}</span>
                    <span className={steeringPresetMetaChipClass()}>
                      {row.scope === "tenant"
                        ? labels.savedViews.orgBadgeTenant
                        : labels.savedViews.orgBadgeTeam}
                    </span>
                    {canArchiveOrgRow(row) ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7"
                        disabled={Boolean(applyingViewId)}
                        onClick={() => runUnarchiveOrg(row)}
                      >
                        {labels.savedViews.unarchiveOrg}
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            </details>
          ) : null}

          {showOrgSave ? (
            <div className="ui-section-muted mt-2 flex flex-wrap items-end gap-2 rounded-[5px] p-2">
              {orgPresetCaps.canCreateTenant && orgPresetCaps.canCreateTeam ? (
                <div className="flex gap-3 text-[11px]">
                  <label className="flex items-center gap-1">
                    <input
                      type="radio"
                      name="finance-steering-org-scope"
                      checked={orgSaveScope === "tenant"}
                      onChange={() => setOrgSaveScope("tenant")}
                    />
                    {labels.savedViews.saveAsOrgTenant}
                  </label>
                  <label className="flex items-center gap-1">
                    <input
                      type="radio"
                      name="finance-steering-org-scope"
                      checked={orgSaveScope === "team"}
                      onChange={() => setOrgSaveScope("team")}
                    />
                    {labels.savedViews.saveAsOrgTeam}
                  </label>
                </div>
              ) : null}
              <div className="min-w-[12rem] flex-1">
                <label className="block text-[10px] ui-text-muted" htmlFor="finance-steering-org-save-name">
                  {labels.savedViews.orgNamePlaceholder}
                </label>
                <input
                  id="finance-steering-org-save-name"
                  value={orgSaveName}
                  onChange={(e) => setOrgSaveName(e.target.value)}
                  className="mt-0.5 w-full ui-input-compact text-sm"
                  maxLength={120}
                />
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={orgSaving || !orgSaveName.trim() || Boolean(applyingViewId)}
                onClick={() => void onSaveOrgPreset()}
              >
                {orgSaving ? labels.savedViews.saveSubmitting : labels.savedViews.orgSaveSubmit}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowOrgSave(false);
                  setOrgSaveName("");
                }}
              >
                {labels.savedViews.orgSaveCancel}
              </Button>
            </div>
          ) : null}

          {showOrgGovernancePanel && orgPresets.length > 0 ? (
            <details className="mt-2 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/90 px-2 py-1.5">
              <summary className="cursor-pointer text-[11px] font-semibold ui-text-strong">
                {labels.governance.panelTitle}
              </summary>
              <p className="mt-1 text-[10px] leading-snug ui-text-secondary">{labels.governance.panelHint}</p>
              <ul className="mt-2 space-y-2">
                {sortFinanceSteeringOrgPresetRows(orgPresets).map((row) => {
                  const state = deriveFinanceSteeringOrgPresetGovernanceState({
                    isArchived: row.isArchived,
                    isRecommended: row.isRecommended,
                    isArchiveCandidate: row.isArchiveCandidate,
                    usageApplyCount: row.usageApplyCount,
                    usageLastAppliedAt: row.usageLastAppliedAt,
                    createdAtIso: row.createdAt,
                    nowMs: Date.now(),
                  });
                  const stateText = financeSteeringGovernanceStateText(labels.governance, state);
                  const lastLine = row.usageLastAppliedAt
                    ? t("finance.steeringSingleView.governance.lastAppliedLabel", {
                        date: fmt.date(row.usageLastAppliedAt),
                      })
                    : labels.governance.lastAppliedNever;
                  const countLine = t("finance.steeringSingleView.governance.applyCountLabel", {
                    count: String(row.usageApplyCount),
                  });
                  return (
                    <li
                      key={row.id}
                      className="rounded-[5px] border border-[var(--shell-border-subtle)]/80 bg-[var(--shell-card-bg)]/80 px-2 py-1.5 text-[10px]"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium ui-text-strong">{row.name}</p>
                          <p className="ui-text-muted">
                            {row.scope === "tenant"
                              ? labels.savedViews.orgBadgeTenant
                              : labels.savedViews.orgBadgeTeam}{" "}
                            · {stateText}
                          </p>
                          <p className="mt-0.5 ui-text-muted">{lastLine}</p>
                          <p className="ui-text-muted">{countLine}</p>
                        </div>
                        {!row.isArchived ? (
                          <div className="flex shrink-0 flex-wrap gap-1">
                            <button
                              type="button"
                              disabled={pending || Boolean(applyingViewId) || row.isArchiveCandidate}
                              onClick={() => runToggleArchiveCandidate(row, true)}
                              className="ui-status ui-status--warn disabled:opacity-50"
                            >
                              {labels.governance.markArchiveCandidate}
                            </button>
                            <button
                              type="button"
                              disabled={pending || Boolean(applyingViewId) || !row.isArchiveCandidate}
                              onClick={() => runToggleArchiveCandidate(row, false)}
                              className="rounded-[5px] border border-[var(--shell-border-strong)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--shell-text-primary)] hover:bg-[var(--shell-nav-hover-bg)] disabled:opacity-50"
                            >
                              {labels.governance.clearArchiveCandidate}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </details>
          ) : null}
        </PresetTabPanel>
      </TabsContent>
      ) : null}
    </Tabs>
  );
}
