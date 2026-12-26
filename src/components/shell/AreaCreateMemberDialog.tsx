"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ProjectMemberAddDialog } from "@/components/projects/ProjectMemberAddDialog";
import {
  loadAreaCreateMemberBootstrapAction,
  type AreaCreateMemberBootstrap,
} from "@/app/(main)/dashboard/_actions/load-area-create-bootstraps";

const EMPTY: AreaCreateMemberBootstrap = {
  projects: [],
  employees: [],
  vendors: [],
  existingRows: [],
};

export function AreaCreateMemberDialog({
  open,
  onOpenChange,
  defaultProjectId = "",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultProjectId?: string;
}) {
  const searchParams = useSearchParams();
  const projectFromQuery = searchParams.get("project") ?? "";
  const resolvedProjectId = defaultProjectId || projectFromQuery;
  const [boot, setBoot] = useState<AreaCreateMemberBootstrap>(EMPTY);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void loadAreaCreateMemberBootstrapAction().then((data) => {
      if (!cancelled) setBoot(data);
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <ProjectMemberAddDialog
      key={open ? `open:${resolvedProjectId}` : "closed"}
      open={open}
      onOpenChange={onOpenChange}
      projects={boot.projects}
      employees={boot.employees}
      vendors={boot.vendors}
      existingRows={boot.existingRows}
      defaultProjectId={resolvedProjectId}
    />
  );
}
