"use client";

import { ProjectTimeEntriesPanel } from "@/components/projects/ProjectTimeEntriesPanel";
import type { TimesheetReportMember } from "@/components/projects/ProjectTimesheetReportDialog";

export function ProjectTimeEntriesPageClient({
  projectId,
  reportMembers = null,
}: {
  projectId: string;
  /** Gesetzt, wenn Stundenberichte eingelesen werden dürfen. */
  reportMembers?: TimesheetReportMember[] | null;
}) {
  return (
    <ProjectTimeEntriesPanel
      projectId={projectId}
      variant="full"
      showMonthFilter
      reportMembers={reportMembers}
    />
  );
}
