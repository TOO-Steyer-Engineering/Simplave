"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Maximize, Network, Plus, Users, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { LIST_BROWSE_SHELL_HEADER_SELECT_CLASS } from "@/components/ui/list-browse-toolbar";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { NativeSelect } from "@/components/ui/native-select";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";
import { useAreaCreateActionBridge } from "@/components/shell/AreaCreateContext";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { buildOrgChartSvg, exportOrgChartPng } from "./_lib/org-chart-export";
import {
  buildOrgTree,
  pruneTreeForProject,
  reduceToContacts,
} from "./_lib/org-chart-tree";
import type {
  OrgChartDepartment,
  OrgChartPerson,
  OrgChartProjectOption,
  OrgTreeNode,
} from "./_lib/org-chart-types";
import { usePanZoom } from "./_lib/use-pan-zoom";
import { OrgChartDepartmentDialog } from "./OrgChartDepartmentDialog";
import { OrgChartTree } from "./OrgChartTree";

type Props = {
  departments: OrgChartDepartment[];
  people: OrgChartPerson[];
  projects: OrgChartProjectOption[];
  canEdit: boolean;
  canOpenHr: boolean;
  initialProjectId?: string;
  /** Kompakte Toolbar ohne ShellPageTitle (Modal). */
  embedded?: boolean;
  /** Projektfilter ausblenden (z. B. Projekt-Detail-Tab). */
  lockProjectFilter?: boolean;
};

export function OrgChartClient({
  departments,
  people,
  projects,
  canEdit,
  canOpenHr,
  initialProjectId = "",
  embedded = false,
  lockProjectFilter = false,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const flushFrame = embedded || isMobile;
  const [contactsOnly, setContactsOnly] = useState(false);
  const [projectId, setProjectId] = useState(initialProjectId);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editDepartmentId, setEditDepartmentId] = useState<string | null>(null);

  const { viewportRef, contentRef, transform, zoomIn, zoomOut, fit, centerNative, viewportHandlers } =
    usePanZoom({ fillViewport: flushFrame });

  useEffect(() => {
    setProjectId(initialProjectId);
  }, [initialProjectId]);

  const fullTree = useMemo(() => buildOrgTree(departments, people), [departments, people]);

  const displayTree = useMemo(() => {
    let tree = fullTree;
    if (projectId) tree = pruneTreeForProject(tree, projectId);
    if (contactsOnly) tree = reduceToContacts(tree);
    return tree;
  }, [fullTree, projectId, contactsOnly]);

  // Beim ersten Rendern und bei Strukturwechseln 1:1 zentrieren (Tab-Schriftgröße).
  useEffect(() => {
    const frame = requestAnimationFrame(centerNative);
    return () => cancelAnimationFrame(frame);
  }, [centerNative, displayTree]);

  const editDepartment = editDepartmentId
    ? (departments.find((d) => d.id === editDepartmentId) ?? null)
    : null;

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openCreate() {
    setEditDepartmentId(null);
    setDialogOpen(true);
  }
  useAreaCreateActionBridge("org.department", openCreate);

  function openEdit(id: string) {
    setEditDepartmentId(id);
    setDialogOpen(true);
  }

  function onExportPng() {
    // Exportiert exakt die aktuelle Ansicht (Filter + eingeklappte Teilbäume).
    const stripCollapsed = (node: OrgTreeNode): OrgTreeNode =>
      collapsedIds.has(node.id)
        ? { ...node, children: [] }
        : { ...node, children: node.children.map(stripCollapsed) };
    const visibleTree = displayTree.map(stripCollapsed);
    const built = buildOrgChartSvg(visibleTree, {
      head: t("orgChart.head"),
      withoutDepartment: t("orgChart.withoutDepartment"),
    });
    const date = new Date().toISOString().slice(0, 10);
    void exportOrgChartPng(built, `organigramm-${date}.png`);
  }

  const isEmpty = displayTree.length === 0;

  const projectFilter =
    projects.length > 0 && !lockProjectFilter ? (
      <NativeSelect
        size="sm"
        value={projectId}
        onChange={(e) => setProjectId(e.target.value)}
        className={LIST_BROWSE_SHELL_HEADER_SELECT_CLASS}
        aria-label={t("orgChart.projectFilterLabel")}
      >
        <option value="">{t("orgChart.projectFilterAll")}</option>
        {projects.map((p) => {
          const code = p.code?.trim();
          return (
            <option key={p.id} value={p.id}>
              {code ? `${code} – ${p.name}` : p.name}
            </option>
          );
        })}
      </NativeSelect>
    ) : null;

  const canvasToolbar = (
    <div
      className="pointer-events-auto absolute top-3 right-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center justify-end gap-1.5 rounded-lg border border-[var(--shell-border-subtle)] bg-white dark:bg-[var(--color-bg)] p-1 shadow-sm"
      role="toolbar"
      onPointerDown={(event) => event.stopPropagation()}
      onWheel={(event) => event.stopPropagation()}
    >
      <BrowseHoverHint
        title={t("orgChart.exportPng")}
        body={t("orgChart.exportPngHint")}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0"
            onClick={onExportPng}
            disabled={isEmpty}
            aria-label={t("orgChart.exportPng")}
          />
        }
      >
        <Download aria-hidden />
      </BrowseHoverHint>
      <BrowseHoverHint
        title={t("orgChart.contactsOnly")}
        body={t("orgChart.contactsOnlyHint")}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={cn("shrink-0", contactsOnly && "bg-muted text-foreground")}
            onClick={() => setContactsOnly((prev) => !prev)}
            aria-pressed={contactsOnly}
            aria-label={t("orgChart.contactsOnly")}
          />
        }
      >
        <Users aria-hidden />
      </BrowseHoverHint>
      {embedded ? projectFilter : null}
      <div
        className="flex shrink-0 items-center overflow-hidden rounded-md border border-[var(--shell-border-subtle)]"
        role="group"
      >
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-[5px]"
          onClick={zoomIn}
          disabled={isEmpty}
          aria-label={t("orgChart.zoomIn")}
          title={t("orgChart.zoomIn")}
        >
          <ZoomIn aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-[5px] border-x border-[var(--shell-border-subtle)]"
          onClick={fit}
          disabled={isEmpty}
          aria-label={t("orgChart.zoomFit")}
          title={t("orgChart.zoomFit")}
        >
          <Maximize aria-hidden />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="rounded-[5px]"
          onClick={zoomOut}
          disabled={isEmpty}
          aria-label={t("orgChart.zoomOut")}
          title={t("orgChart.zoomOut")}
        >
          <ZoomOut aria-hidden />
        </Button>
      </div>
    </div>
  );

  return (
    <div className={cn("flex min-h-0 flex-1 flex-col", embedded && "h-full")}>
      {!embedded ? (
        <ShellPageTitle title={t("orgChart.title")} trailing={projectFilter} />
      ) : null}

      {isEmpty ? (
        <Empty className={cn("min-h-0 flex-1", flushFrame ? "rounded-none border-0 shadow-none" : "ui-card mt-4")}>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Network aria-hidden />
            </EmptyMedia>
            <EmptyTitle>{t("orgChart.empty.title")}</EmptyTitle>
            <EmptyDescription>{t("orgChart.empty.hint")}</EmptyDescription>
          </EmptyHeader>
          {canEdit && !projectId ? (
            <Button type="button" size="sm" onClick={openCreate}>
              <Plus aria-hidden />
              {t("orgChart.newDepartment")}
            </Button>
          ) : null}
        </Empty>
      ) : (
        <div
          ref={viewportRef}
          className={cn(
            "org-chart-canvas relative min-h-0 flex-1 touch-none overflow-hidden",
            flushFrame ? "rounded-none border-0 shadow-none" : "ui-card",
          )}
          style={{ cursor: "grab" }}
          {...viewportHandlers}
        >
          <div
            ref={contentRef}
            className="inline-block origin-top-left"
            style={{
              transform: `translate(${transform.x}px, ${transform.y}px) scale(${transform.scale})`,
            }}
          >
            <OrgChartTree
              roots={displayTree}
              collapsedIds={collapsedIds}
              canEdit={canEdit}
              canOpenHr={canOpenHr}
              departments={departments}
              onToggleCollapse={toggleCollapse}
              onEdit={openEdit}
            />
          </div>
          {canvasToolbar}
        </div>
      )}

      <OrgChartDepartmentDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        department={editDepartment}
        departments={departments}
        people={people}
      />
    </div>
  );
}
