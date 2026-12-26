import Link from "next/link";
import type { ProjectAbnahmenPageContext } from "@/lib/projects/project-abnahmen-read-model";
import { ShellPageTitle } from "@/components/shell/ShellPageTitle";

export type ProjectAbnahmenWorkbenchLabels = {
  back: string;
  pageTitle: string;
  intro: string;
  firstVersionBadge: string;
  projectContextLabel: string;
  projectCodeLabel: string;
  projectNameLabel: string;
  operationalStatusLabel: string;
  operationalStatusActive: string;
  operationalStatusInactive: string;
  statusTitle: string;
  statusBody: string;
  contextTitle: string;
  contextBody: string;
  openPointsTitle: string;
  openPoint1: string;
  openPoint2: string;
  openPoint3: string;
  prerequisitesTitle: string;
  prerequisitesBody: string;
  dataNote: string;
};

type Props = {
  projectId: string;
  context: ProjectAbnahmenPageContext;
  labels: ProjectAbnahmenWorkbenchLabels;
};

export function ProjectAbnahmenWorkbench({ projectId, context, labels }: Props) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <ShellPageTitle title={labels.pageTitle} />
            <span className="ui-status ui-status--warn">
              {labels.firstVersionBadge}
            </span>
          </div>
          <p className="mt-1 max-w-3xl text-sm text-[var(--shell-text-secondary)]">{labels.intro}</p>
        </div>
        <Link
          href={`/dashboard/projects/${projectId}/work`}
          className="shrink-0 text-sm ui-link"
        >
          {labels.back}
        </Link>
      </div>

      <div className="rounded-xl border bg-[var(--shell-card-bg)] p-4 sm:p-6">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--shell-text-muted)]">
          {labels.projectContextLabel}
        </h2>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[var(--shell-text-muted)]">{labels.projectCodeLabel}</dt>
            <dd className="font-medium text-[var(--shell-text-primary)]">{context.code ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{labels.projectNameLabel}</dt>
            <dd className="font-medium text-[var(--shell-text-primary)]">{context.name}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-[var(--shell-text-muted)]">{labels.operationalStatusLabel}</dt>
            <dd className="font-medium text-[var(--shell-text-primary)]">
              {context.isActive ? labels.operationalStatusActive : labels.operationalStatusInactive}
            </dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border bg-[var(--shell-card-bg)] p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{labels.statusTitle}</h2>
        <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">{labels.statusBody}</p>
      </div>

      <div className="rounded-xl border bg-[var(--shell-card-bg)] p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{labels.contextTitle}</h2>
        <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">{labels.contextBody}</p>
      </div>

      <div className="rounded-xl border bg-[var(--shell-card-bg)] p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{labels.openPointsTitle}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-[var(--shell-text-secondary)]">
          <li>{labels.openPoint1}</li>
          <li>{labels.openPoint2}</li>
          <li>{labels.openPoint3}</li>
        </ul>
      </div>

      <div className="rounded-xl border bg-[var(--shell-card-bg)] p-4 sm:p-6">
        <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{labels.prerequisitesTitle}</h2>
        <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">{labels.prerequisitesBody}</p>
        <p className="mt-4 text-xs text-[var(--shell-text-muted)]">{labels.dataNote}</p>
      </div>
    </div>
  );
}
