"use client";

import { Suspense } from "react";
import { useRouter } from "next/navigation";
import { EllipsisVertical } from "lucide-react";
import { ContextTabs, useContextTabParam } from "@/components/nav/ContextTabs";
import { ShellTabChromeNavigation } from "@/components/nav/ShellTabChromeNavigation";
import { useProjectsWorkspaceDetailHeaderSlot } from "../ProjectsWorkspaceDetailHeaderSlot";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";
import {
  DEFAULT_PROJECT_L3_TAB,
  PROJECT_L3_TABS,
  type ProjectL3Tab,
} from "@/lib/nav/arni-menu-ia";
import { toggleFavorite, archiveProject, unarchiveProject } from "../actions";

type Props = {
  projectId: string;
  isActive: boolean;
  isFavorite: boolean;
};

function ProjectDetailL3Tabs({ phoneDock = false }: { phoneDock?: boolean }) {
  const t = useT();
  const { tab, setTab } = useContextTabParam(PROJECT_L3_TABS, DEFAULT_PROJECT_L3_TAB);
  const tabs = PROJECT_L3_TABS.map((id) => ({
    id,
    label: t(`projects.detail.tabs.${id}`),
  }));

  if (phoneDock) {
    return (
      <ContextTabs
        placement="shell"
        tabs={tabs}
        activeTab={tab}
        onTabChange={(id) => setTab(id as ProjectL3Tab)}
        ariaLabel={t("projects.title")}
      />
    );
  }

  return (
    <nav aria-label={t("projects.title")} className="min-w-0 flex-1">
      <ShellTabChromeNavigation
        items={tabs}
        activeId={tab}
        onSelect={(id) => setTab(id as ProjectL3Tab)}
        variant="shell"
        className="min-w-0"
      />
    </nav>
  );
}

function ProjectDetailActions({ projectId, isActive, isFavorite }: Props) {
  const t = useT();
  const router = useRouter();

  async function handleFavorite() {
    await toggleFavorite(projectId);
    router.refresh();
  }

  async function handleArchive() {
    if (isActive) await archiveProject(projectId);
    else await unarchiveProject(projectId);
    router.refresh();
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label={t("common.actions")}
            />
          }
        >
          <EllipsisVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => void handleFavorite()}>
            {isFavorite ? t("projects.list.removeFromFavorites") : t("projects.list.addToFavorites")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void handleArchive()}>
            {isActive ? t("projects.list.archive") : t("projects.list.reactivate")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function ProjectDetailMobileChrome({ projectId, isActive, isFavorite }: Props) {
  useProjectsWorkspaceDetailHeaderSlot(
    <ProjectDetailActions projectId={projectId} isActive={isActive} isFavorite={isFavorite} />,
  );
  return (
    <Suspense fallback={null}>
      <ProjectDetailL3Tabs phoneDock />
    </Suspense>
  );
}

/** Projekt-L3-Tabs: Desktop/Tablet im Detail-Panel; Phone im Dock über der Tab-Bar. */
export function ProjectDetailHeader({ projectId, isActive, isFavorite }: Props) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <ProjectDetailMobileChrome
        projectId={projectId}
        isActive={isActive}
        isFavorite={isFavorite}
      />
    );
  }

  return (
    <div className="flex h-full min-h-0 min-w-0 w-full items-center gap-1.5">
      <Suspense fallback={null}>
        <ProjectDetailL3Tabs />
      </Suspense>
      <ProjectDetailActions projectId={projectId} isActive={isActive} isFavorite={isFavorite} />
    </div>
  );
}
