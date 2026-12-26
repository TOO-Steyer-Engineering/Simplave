"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { ProjectMemberRoleBadgeSelect } from "@/components/projects/ProjectMemberRoleBadgeSelect";
import { Badge } from "@/components/ui/badge";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import type {
  ProjectMemberBrowseRow,
  ProjectMemberVendorOption,
} from "@/app/(main)/dashboard/projects/members/_lib/project-members-types";
import type { MemberDetailTab } from "@/lib/finance/partners-members-hub-url";
import {
  memberRoleI18nKey,
  type ProjectMemberRole,
} from "@/lib/projects/project-members-ui-patterns";
import {
  memberPersonDisplayName,
  type MemberPersonAggregate,
} from "@/app/(main)/dashboard/projects/members/_lib/project-members-client-query";
import { Routes } from "@/lib/routes";
import {
  MEMBER_HUB_PANEL_HEAD_CLASS,
  MemberDetailContextTabs,
} from "./MemberDetailContextTabs";

export type MemberNoteDraftUpdate = {
  row: ProjectMemberBrowseRow;
  comment: string;
};

type Props = {
  data: MemberPersonAggregate | null;
  tab: MemberDetailTab;
  onTabChange: (tab: MemberDetailTab) => void;
  onBack?: () => void;
  canManage?: boolean;
  vendors?: ProjectMemberVendorOption[];
  pendingKey?: string | null;
  notesPending?: boolean;
  onUpdateRole?: (row: ProjectMemberBrowseRow, role: ProjectMemberRole) => void;
  onUpdateVendor?: (row: ProjectMemberBrowseRow, vendorId: string | null) => void;
  onSaveNotes?: (updates: MemberNoteDraftUpdate[]) => void;
  onRemove?: (row: ProjectMemberBrowseRow) => void;
};

function projectDisplayName(row: ProjectMemberBrowseRow) {
  return row.projectCode ? `${row.projectCode} — ${row.projectName}` : row.projectName;
}

function membershipKey(row: ProjectMemberBrowseRow) {
  return `${row.projectId}:${row.employeeId}`;
}

function notesBaselineFromMemberships(memberships: ProjectMemberBrowseRow[]) {
  const next: Record<string, string> = {};
  for (const row of memberships) {
    next[membershipKey(row)] = row.comment ?? "";
  }
  return next;
}

export function MemberDetailPanel({
  data,
  tab,
  onTabChange,
  onBack,
  canManage = false,
  vendors = [],
  pendingKey = null,
  notesPending = false,
  onUpdateRole,
  onUpdateVendor,
  onSaveNotes,
  onRemove,
}: Props) {
  const t = useT();
  const memberships = data?.memberships ?? [];
  const notesBaselineKey = `${data?.employeeId ?? ""}|${memberships
    .map((row) => `${membershipKey(row)}:${row.comment ?? ""}`)
    .join("|")}`;
  const notesBaseline = useMemo(
    () => notesBaselineFromMemberships(memberships),
    // memberships identity changes every render; key encodes employee + comments.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [notesBaselineKey],
  );
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>(notesBaseline);

  useEffect(() => {
    setNoteDrafts(notesBaseline);
  }, [notesBaseline]);

  if (!data) {
    return (
      <Empty className="h-full border-0">
        <EmptyHeader>
          <EmptyTitle>{t("finance.partners.selectMember")}</EmptyTitle>
          <EmptyDescription>{t("finance.partners.selectMemberHint")}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const person = data;
  const employeeName = memberPersonDisplayName(person);
  const notesDirty = person.memberships.some((row) => {
    const key = membershipKey(row);
    return (noteDrafts[key] ?? "").trim() !== (row.comment ?? "").trim();
  });
  const showNotesSaveBar = tab === "notes" && canManage && Boolean(onSaveNotes);

  function patchNoteDraft(key: string, value: string) {
    setNoteDrafts((prev) => ({ ...prev, [key]: value }));
  }

  function handleSaveNotes() {
    if (!onSaveNotes || !notesDirty) return;
    const updates: MemberNoteDraftUpdate[] = [];
    for (const row of person.memberships) {
      const key = membershipKey(row);
      const next = (noteDrafts[key] ?? "").trim();
      const prev = (row.comment ?? "").trim();
      if (next === prev) continue;
      updates.push({ row, comment: next });
    }
    if (updates.length === 0) return;
    onSaveNotes(updates);
  }

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
      <header className={MEMBER_HUB_PANEL_HEAD_CLASS}>
        {onBack ? (
          <BackButton aria-label={t("common.back")} onClick={onBack} />
        ) : null}
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">
          {employeeName}
          {!data.employeeIsActive ? (
            <span className="ml-2 font-normal text-muted-foreground">
              {t("projects.members.inactive")}
            </span>
          ) : null}
        </h2>
        <Link
          href={Routes.hr.employee(data.employeeId)}
          className={buttonClasses({ variant: "outline", size: "sm" })}
        >
          {t("common.details")}
        </Link>
      </header>
      <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        <div className="mb-4">
          <MemberDetailContextTabs placement="panel" tab={tab} onTabChange={onTabChange} />
        </div>

        {tab === "core" ? (
          <div className="space-y-3">
            <div className="ui-section grid grid-cols-1 gap-3 p-4 text-sm sm:grid-cols-2">
              <div>
                <span className="text-[var(--shell-text-muted)]">
                  {t("projects.members.colEmployee")}
                </span>
                <p className="font-medium">
                  <Link href={Routes.hr.employee(data.employeeId)} className="ui-link">
                    {employeeName}
                  </Link>
                </p>
              </div>
              <div>
                <span className="text-[var(--shell-text-muted)]">
                  {t("projects.members.colEmployeeNumber")}
                </span>
                <p className="font-medium">{data.employeeNumber ?? "—"}</p>
              </div>
            </div>

            {data.memberships.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("projects.members.empty")}</p>
            ) : (
              <ul className="space-y-2">
                {data.memberships.map((row) => {
                  const key = membershipKey(row);
                  const pending = pendingKey === key;
                  return (
                    <li key={row.id} className="ui-section flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <Link
                            href={Routes.projects.project(row.projectId)}
                            className="truncate text-sm font-medium text-[var(--theme-link)] hover:underline"
                          >
                            {projectDisplayName(row)}
                          </Link>
                          {!row.projectIsActive ? (
                            <Badge variant="neutral" className="text-[10px]">
                              {t("projects.detail.archived")}
                            </Badge>
                          ) : null}
                        </div>
                        {row.memberRole === "external" ? (
                          <div className="pt-1">
                            <span className="text-xs text-muted-foreground">
                              {t("projects.members.colVendor")}
                            </span>
                            {canManage && onUpdateVendor ? (
                              <NativeSelect
                                value={row.vendorId ?? ""}
                                disabled={pending}
                                className="mt-1 w-full min-w-0"
                                onChange={(e) =>
                                  onUpdateVendor(row, e.target.value || null)
                                }
                              >
                                <option value="">{t("projects.members.selectVendor")}</option>
                                {vendors.map((vendor) => (
                                  <option key={vendor.id} value={vendor.id}>
                                    {vendor.name}
                                  </option>
                                ))}
                              </NativeSelect>
                            ) : (
                              <p className="text-sm">{row.vendorName ?? "—"}</p>
                            )}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {canManage && onUpdateRole ? (
                          <ProjectMemberRoleBadgeSelect
                            value={row.memberRole}
                            disabled={pending}
                            label={t(
                              `projects.members.role.${memberRoleI18nKey(row.memberRole)}`,
                            )}
                            roleLabel={(role) =>
                              t(`projects.members.role.${memberRoleI18nKey(role)}`)
                            }
                            onChange={(role) => onUpdateRole(row, role)}
                          />
                        ) : (
                          <Badge variant="secondary">
                            {t(
                              `projects.members.role.${memberRoleI18nKey(row.memberRole)}`,
                            )}
                          </Badge>
                        )}
                        {canManage && onRemove ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={pending}
                            aria-label={t("projects.members.remove")}
                            onClick={() => onRemove(row)}
                          >
                            <Trash2 className="size-4 text-destructive" aria-hidden />
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        {tab === "notes" ? (
          <div className="space-y-3">
            {data.memberships.length === 0 ? (
              <p className="text-sm text-muted-foreground">—</p>
            ) : (
              data.memberships.map((row) => {
                const key = membershipKey(row);
                return (
                  <div key={row.id} className="ui-section space-y-2 p-4">
                    <p className="text-sm font-medium">{projectDisplayName(row)}</p>
                    {canManage && onSaveNotes ? (
                      <Input
                        value={noteDrafts[key] ?? ""}
                        disabled={notesPending}
                        className="min-w-0 text-sm"
                        placeholder="—"
                        onChange={(e) => patchNoteDraft(key, e.target.value)}
                      />
                    ) : (
                      <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                        {row.comment?.trim() ? row.comment : "—"}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : null}
      </div>
      {showNotesSaveBar ? (
        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] px-4 py-3">
          <Button
            type="button"
            size="sm"
            disabled={!notesDirty || notesPending}
            onClick={handleSaveNotes}
          >
            {notesPending ? t("common.saving") : t("common.save")}
          </Button>
        </footer>
      ) : null}
    </section>
  );
}
