"use client";

import type { ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { EntityNotesPanel } from "@/components/notes/EntityNotesPanel";
import {
  ProjectDetailFolderToolbarProvider,
  useProjectDetailFolderToolbarRender,
} from "@/components/projects/ProjectDetailFolderToolbar";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

function ProjectDetailNotesRow({
  projectId,
  hide,
}: {
  projectId: string;
  hide: boolean;
}) {
  const folderToolbar = useProjectDetailFolderToolbarRender();
  const hasToolbar = folderToolbar != null;
  return (
    <div
      className={cn(
        hide && "hidden",
        hasToolbar ? "shrink-0 px-4 pt-3" : "h-0 overflow-visible",
      )}
    >
      <EntityNotesPanel
        entityType="project"
        entityId={projectId}
        createViaShell
        trailing={folderToolbar}
      />
    </div>
  );
}

export function ProjectDetailChrome({
  projectId,
  header,
  children,
}: {
  projectId: string;
  header?: ReactNode;
  children: ReactNode;
}) {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab");
  const flushContent = tab === "organigram";
  const hideNotesRow = tab === "organigram" || tab === "wiki";
  const isMobile = useIsMobile();

  return (
    <ProjectDetailFolderToolbarProvider>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {header ? (
          isMobile ? (
            header
          ) : (
            <div className="shrink-0 px-4 pt-4">{header}</div>
          )
        ) : null}
        <ProjectDetailNotesRow hide={hideNotesRow} projectId={projectId} />
        <div
          className={cn(
            "relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain",
            !flushContent && "p-4",
          )}
        >
          {children}
        </div>
      </div>
    </ProjectDetailFolderToolbarProvider>
  );
}
