"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { ChevronRight, FolderKanban, LayoutDashboard, Star } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import { useEntityDocumentRowActions } from "@/lib/documents/use-entity-document-context-menu-actions";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { projectStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";
import type { ProjectBrowseRow } from "./_lib/load-project-browse-data";
import { resolveProjectBrowseStatus } from "./_lib/projects-browse-client-query";
import {
  PROJECTS_WORKSPACE_DASHBOARD_ID,
  groupProjectsWorkspaceList,
} from "./_lib/projects-workspace-list";

function projectInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "?";
}

function ProjectBrowseAvatar({
  project,
  className,
  fallbackClassName,
}: {
  project: ProjectBrowseRow;
  className?: string;
  fallbackClassName?: string;
}) {
  return (
    <Avatar className={className}>
      {project.photo_url ? <AvatarImage src={project.photo_url} alt="" /> : null}
      <AvatarFallback className={fallbackClassName}>
        {projectInitials(project.name) || <FolderKanban className="size-4" />}
      </AvatarFallback>
    </Avatar>
  );
}

type ProjectItemProps = {
  project: ProjectBrowseRow;
  hubSelected: boolean;
  isFavorite: boolean;
  statusLabel: string;
  onSelect: (projectId: string) => void;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
};

function ProjectBrowseListItem({
  project,
  hubSelected,
  isFavorite,
  statusLabel,
  onSelect,
  documentMenuCapabilities,
}: ProjectItemProps) {
  const t = useT();
  const code = project.code?.trim() || null;
  const customer = project.customer_name?.trim() || null;
  const status = resolveProjectBrowseStatus(project);

  const baseActions = useMemo<ListTableRowAction[]>(
    () => [
      {
        id: "open-project",
        label: t("projects.list.open"),
        onSelect: () => onSelect(project.id),
      },
    ],
    [onSelect, project.id, t],
  );

  const contextMenuActions = useEntityDocumentRowActions(
    baseActions,
    {
      entityType: "project",
      entityId: project.id,
      customerId: project.finance_customer_id,
      displayName: project.name,
      customerName: project.customer_name,
    },
    documentMenuCapabilities,
  );

  const item = (
    <Item
      variant={hubSelected ? "muted" : "default"}
      className="cursor-pointer flex-nowrap"
      onClick={() => onSelect(project.id)}
    >
      <ItemMedia>
        <ProjectBrowseAvatar project={project} />
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full">
          <span className="truncate">{project.name}</span>
        </ItemTitle>
        <div className="flex w-full min-w-0 items-center justify-between gap-2">
          {code ? (
            <span className="shrink-0 font-mono text-xs text-muted-foreground" data-list-number>
              {code}
            </span>
          ) : null}
          <Badge
            variant={projectStatusBadgeVariant(status)}
            className={cn("shrink-0 text-[0.65rem]", code ? null : "ml-auto")}
          >
            {statusLabel}
          </Badge>
        </div>
        {customer ? <ItemDescription className="truncate">{customer}</ItemDescription> : null}
      </ItemContent>
      {isFavorite ? (
        <ItemActions>
          <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
        </ItemActions>
      ) : null}
    </Item>
  );

  return (
    <AppContextMenuSurface actions={contextMenuActions} render={<div className="w-full" />}>
      {item}
    </AppContextMenuSurface>
  );
}

type RailNavButtonProps = {
  label: string;
  selected: boolean;
  onClick: () => void;
  photoUrl?: string | null;
  children: ReactNode;
};

function RailNavButton({
  label,
  selected,
  onClick,
  photoUrl,
  children,
}: RailNavButtonProps) {
  const trigger = (
    <button
      type="button"
      className={cn(
        "relative flex size-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted/80",
        selected && "bg-muted ring-2 ring-primary/60",
      )}
      onClick={onClick}
      aria-label={label}
    />
  );

  if (photoUrl) {
    return (
      <HoverCard>
        <HoverCardTrigger render={trigger}>{children}</HoverCardTrigger>
        <HoverCardContent
          side="right"
          align="start"
          className="flex w-auto max-w-[400px] flex-col gap-1.5 p-1.5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- public project photo URL, size-capped preview */}
          <img
            src={photoUrl}
            alt={label}
            className="max-h-[35vh] w-auto max-w-[min(400px,calc(100vw-6rem))] rounded-md object-contain"
          />
          <p className="px-1 text-xs text-popover-foreground">{label}</p>
        </HoverCardContent>
      </HoverCard>
    );
  }

  return (
    <Tooltip>
      <TooltipTrigger render={trigger}>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

type Props = {
  projects: ProjectBrowseRow[];
  favoriteIds: string[];
  selectedId: string;
  onSelectDashboard: () => void;
  onSelectProject: (projectId: string) => void;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  headerActions?: ReactNode;
  variant?: "full" | "rail";
  onToggleCollapsed?: () => void;
};

export function ProjectsBrowseList({
  projects,
  favoriteIds,
  selectedId,
  onSelectDashboard,
  onSelectProject,
  documentMenuCapabilities,
  headerActions,
  variant = "full",
  onToggleCollapsed,
}: Props) {
  const t = useT();
  const { favorites, rest } = groupProjectsWorkspaceList(projects, favoriteIds);
  const favoriteSet = new Set(favoriteIds);
  const statusLabels: Record<string, string> = {
    ACTIVE: t("dashboard.overview.projectStatus.active"),
    COMPLETED: t("dashboard.overview.projectStatus.completed"),
    ON_HOLD: t("dashboard.overview.projectStatus.onHold"),
    CANCELLED: t("dashboard.overview.projectStatus.cancelled"),
    ARCHIVED: t("dashboard.overview.projectStatus.archived"),
  };

  if (variant === "rail") {
    const orderedProjects = [...favorites, ...rest];

    return (
      <section
        aria-label={t("projects.list.title")}
        className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden"
      >
        {onToggleCollapsed ? (
          <div className="flex shrink-0 justify-center border-b border-[var(--shell-border-subtle)] py-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={onToggleCollapsed}
              title={t("projects.workspace.expandList")}
              aria-label={t("projects.workspace.expandList")}
            >
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
        ) : null}
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col items-center gap-1 p-2">
            <RailNavButton
              label={t("projects.workspace.overviewTooltip")}
              selected={selectedId === PROJECTS_WORKSPACE_DASHBOARD_ID}
              onClick={onSelectDashboard}
            >
              <Avatar className="size-9">
                <AvatarFallback>
                  <LayoutDashboard className="size-4" />
                </AvatarFallback>
              </Avatar>
            </RailNavButton>
            {orderedProjects.map((project) => {
              const isFavorite = favoriteSet.has(project.id);
              return (
                <RailNavButton
                  key={project.id}
                  label={project.name}
                  selected={project.id === selectedId}
                  photoUrl={project.photo_url}
                  onClick={() => onSelectProject(project.id)}
                >
                  <span className="relative">
                    <ProjectBrowseAvatar
                      project={project}
                      className="size-9"
                      fallbackClassName="text-xs"
                    />
                    {isFavorite ? (
                      <Star
                        className="absolute -right-0.5 -top-0.5 size-3 fill-amber-400 text-amber-400"
                        aria-hidden
                      />
                    ) : null}
                  </span>
                </RailNavButton>
              );
            })}
          </div>
        </ScrollArea>
      </section>
    );
  }

  return (
    <section
      aria-label={t("projects.list.title")}
      className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden"
    >
      {headerActions ? (
        <div className="flex h-9 min-h-9 shrink-0 items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3">
          <div className="ml-auto flex min-w-0 items-center justify-end gap-2">
            {headerActions}
          </div>
        </div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        <ItemGroup className="gap-0 p-0">
          <Item
            variant={selectedId === PROJECTS_WORKSPACE_DASHBOARD_ID ? "muted" : "default"}
            className="cursor-pointer flex-nowrap"
            onClick={onSelectDashboard}
          >
            <ItemMedia>
              <Avatar>
                <AvatarFallback>
                  <LayoutDashboard className="size-4" />
                </AvatarFallback>
              </Avatar>
            </ItemMedia>
            <ItemContent className="min-w-0">
              <ItemTitle className="max-w-full">
                <span className="truncate">{t("nav.arni.uebersicht")}</span>
              </ItemTitle>
              <ItemDescription className="truncate">{t("projects.hub.title")}</ItemDescription>
            </ItemContent>
          </Item>
          {favorites.map((project) => (
            <ProjectBrowseListItem
              key={project.id}
              project={project}
              hubSelected={project.id === selectedId}
              isFavorite
              statusLabel={
                statusLabels[resolveProjectBrowseStatus(project)] ??
                resolveProjectBrowseStatus(project)
              }
              onSelect={onSelectProject}
              documentMenuCapabilities={documentMenuCapabilities}
            />
          ))}
          {rest.map((project) => (
            <ProjectBrowseListItem
              key={project.id}
              project={project}
              hubSelected={project.id === selectedId}
              isFavorite={favoriteSet.has(project.id)}
              statusLabel={
                statusLabels[resolveProjectBrowseStatus(project)] ??
                resolveProjectBrowseStatus(project)
              }
              onSelect={onSelectProject}
              documentMenuCapabilities={documentMenuCapabilities}
            />
          ))}
        </ItemGroup>
      </ScrollArea>
    </section>
  );
}
