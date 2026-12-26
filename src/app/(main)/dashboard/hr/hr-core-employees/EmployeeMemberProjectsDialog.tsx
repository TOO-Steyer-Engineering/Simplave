"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClasses } from "@/components/ui/button-classes";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";
import type { ProjectLookupRow } from "./[employeeId]/types";

const BASE = "dashboard.personnel.hrCore.employees" as const;

function formatProjectLabel(project: ProjectLookupRow) {
  return project.code ? `${project.code} – ${project.name}` : project.name;
}

type Props = {
  projects: ProjectLookupRow[];
};

export function EmployeeMemberProjectsDialog({ projects }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={buttonClasses({ variant: "outline", size: "sm" })}
        onClick={() => setOpen(true)}
      >
        {t(`${BASE}.sections.openProjectsHub`)}
      </button>
      <CreateSideSheet open={open} onOpenChange={setOpen}>
        <SheetHeader>
          <SheetTitle>{t(`${BASE}.sections.memberProjectsTitle`)}</SheetTitle>
          <SheetDescription>{t(`${BASE}.sections.memberProjectsDescription`)}</SheetDescription>
        </SheetHeader>
        <ModalDialogBody inset="sheet">
          {projects.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t(`${BASE}.sections.noMemberProjects`)}</p>
          ) : (
            <ul className="space-y-1">
              {projects.map((project) => (
                <li key={project.id}>
                  <Link
                    href={Routes.projects.project(project.id)}
                    className="block rounded-[5px] px-2 py-2 text-sm hover:bg-muted"
                    onClick={() => setOpen(false)}
                  >
                    {formatProjectLabel(project)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </ModalDialogBody>
      </CreateSideSheet>
    </>
  );
}
