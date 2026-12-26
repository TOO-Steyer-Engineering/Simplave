"use client";

import Link from "next/link";
import { ChevronDown, ChevronRight, Mail, Pencil, Phone } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useT } from "@/i18n/useT";
import { telHref } from "@/lib/finance/contact-links";
import { Routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { OrgChartPersonAssignMenu } from "./OrgChartPersonAssignMenu";
import type { OrgChartDepartment, OrgChartPerson, OrgTreeNode } from "./_lib/org-chart-types";

/** Kompakte Direktwahl-Icons (Muster: FinancePartyListCells.ContactIconLink). */
const contactIconLinkClass =
  "inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export function personInitials(person: OrgChartPerson): string {
  return `${person.firstName.charAt(0)}${person.lastName.charAt(0)}`.toUpperCase();
}

function PersonRow({
  person,
  departments,
  canOpenHr,
  canEdit,
}: {
  person: OrgChartPerson;
  departments: OrgChartDepartment[];
  canOpenHr: boolean;
  canEdit: boolean;
}) {
  const fullName = `${person.firstName} ${person.lastName}`;
  const dialNumber = person.mobilePhone?.trim() || person.phone?.trim() || null;
  const email = person.email?.trim() || null;

  return (
    <div className="min-w-0">
      <div className="flex items-start gap-2">
        <Avatar size="sm" className="mt-0.5">
          {person.photoUrl ? <AvatarImage src={person.photoUrl} alt="" /> : null}
          <AvatarFallback>{personInitials(person)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          {canOpenHr ? (
            <Link
              href={Routes.hr.employee(person.id)}
              className="text-sm font-medium text-[var(--shell-text-primary)] hover:underline"
            >
              {fullName}
            </Link>
          ) : (
            <span className="text-sm font-medium text-[var(--shell-text-primary)]">
              {fullName}
            </span>
          )}
          {person.jobTitle ? (
            <p className="text-xs text-[var(--shell-text-muted)]">{person.jobTitle}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-0.5">
          {dialNumber ? (
            <a
              href={telHref(dialNumber)}
              className={contactIconLinkClass}
              aria-label={dialNumber}
              title={dialNumber}
            >
              <Phone className="size-3.5" aria-hidden />
            </a>
          ) : null}
          {email ? (
            <a
              href={`mailto:${email}`}
              className={contactIconLinkClass}
              aria-label={email}
              title={email}
            >
              <Mail className="size-3.5" aria-hidden />
            </a>
          ) : null}
          {canEdit ? (
            <OrgChartPersonAssignMenu person={person} departments={departments} />
          ) : null}
        </div>
      </div>
      {person.projects.length > 0 ? (
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          {person.projects.map((project) => (
            <Tooltip key={project.projectId}>
              <TooltipTrigger
                render={
                  <Link
                    href={Routes.projects.project(project.projectId)}
                    className="min-w-0"
                  />
                }
              >
                <Badge variant={project.isLead ? "default" : "neutral"} className="w-full">
                  {project.code?.trim() || project.name}
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs whitespace-normal">
                {project.name}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type Props = {
  node: OrgTreeNode;
  collapsed: boolean;
  canEdit: boolean;
  canOpenHr: boolean;
  departments: OrgChartDepartment[];
  onToggleCollapse: (id: string) => void;
  onEdit: (id: string) => void;
};

export function OrgChartDepartmentBox({
  node,
  collapsed,
  canEdit,
  canOpenHr,
  departments,
  onToggleCollapse,
  onEdit,
}: Props) {
  const t = useT();
  const name = node.isVirtual ? t("orgChart.withoutDepartment") : node.name;
  const hasChildren = node.children.length > 0;

  return (
    <div
      className={cn(
        "org-chart-department-card ui-card w-80 p-3 text-left",
        node.isVirtual && "border-dashed",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-[var(--shell-text-primary)]">
            {name}
          </span>
          {node.code ? <Badge variant="outline">{node.code}</Badge> : null}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {canEdit && !node.isVirtual ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onEdit(node.id)}
              aria-label={t("orgChart.edit")}
              title={t("orgChart.edit")}
            >
              <Pencil aria-hidden />
            </Button>
          ) : null}
          {hasChildren ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => onToggleCollapse(node.id)}
              aria-label={collapsed ? t("orgChart.expand") : t("orgChart.collapse")}
              title={collapsed ? t("orgChart.expand") : t("orgChart.collapse")}
              aria-expanded={!collapsed}
            >
              {collapsed ? <ChevronRight aria-hidden /> : <ChevronDown aria-hidden />}
            </Button>
          ) : null}
        </div>
      </div>

      {node.head ? (
        <div className="mt-2 rounded-lg bg-[var(--shell-muted-bg)] p-2">
          <PersonRow
            person={node.head}
            departments={departments}
            canOpenHr={canOpenHr}
            canEdit={canEdit}
          />
        </div>
      ) : null}

      {node.members.length > 0 ? (
        <ul className="mt-2 divide-y divide-[var(--shell-border-subtle)] dark:divide-[var(--shell-border-strong)]">
          {node.members.map((member) => (
            <li key={member.id} className="py-2 first:pt-0 last:pb-0">
              <PersonRow
                person={member}
                departments={departments}
                canOpenHr={canOpenHr}
                canEdit={canEdit}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
