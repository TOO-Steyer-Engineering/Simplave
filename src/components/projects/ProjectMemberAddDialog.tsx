"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useT } from "@/i18n/useT";
import {
  PROJECT_MEMBER_ROLE_VALUES,
  memberRoleI18nKey,
} from "@/lib/projects/project-members-ui-patterns";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  addProjectMember,
  createPersonAndAddMember,
} from "@/app/(main)/dashboard/projects/members/actions";
import { appToast } from "@/lib/ui/app-toast";
import type {
  ProjectMemberBrowseRow,
  ProjectMemberEmployeeOption,
  ProjectMemberProjectOption,
  ProjectMemberVendorOption,
} from "@/app/(main)/dashboard/projects/members/_lib/project-members-types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: ProjectMemberProjectOption[];
  employees: ProjectMemberEmployeeOption[];
  vendors: ProjectMemberVendorOption[];
  existingRows: ProjectMemberBrowseRow[];
  defaultProjectId?: string;
};

function employeeLabel(employee: ProjectMemberEmployeeOption, inactiveSuffix: string) {
  const name = `${employee.lastName}, ${employee.firstName}`.trim();
  const number = employee.employeeNumber ? ` (${employee.employeeNumber})` : "";
  const inactive = employee.isActive ? "" : ` ${inactiveSuffix}`;
  return `${name}${number}${inactive}`;
}

export function ProjectMemberAddDialog({
  open,
  onOpenChange,
  projects,
  employees,
  vendors,
  existingRows,
  defaultProjectId = "",
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [memberRole, setMemberRole] = useState<string>("worker");
  const [vendorId, setVendorId] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [newFirst, setNewFirst] = useState("");
  const [newLast, setNewLast] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newInvite, setNewInvite] = useState(true);
  const [newEdited, setNewEdited] = useState(false);

  const memberKeys = useMemo(
    () => new Set(existingRows.map((row) => `${row.projectId}:${row.employeeId}`)),
    [existingRows],
  );

  const matches = useMemo(() => {
    if (!projectId) return [];
    const q = search.trim().toLowerCase();
    return employees
      .filter((employee) => {
        if (memberKeys.has(`${projectId}:${employee.id}`)) return false;
        if (!q) return true;
        const haystack = [
          employee.firstName,
          employee.lastName,
          employee.employeeNumber ?? "",
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 25);
  }, [employees, memberKeys, projectId, search]);

  function resetForm() {
    setProjectId(defaultProjectId);
    setMemberRole("worker");
    setVendorId("");
    setSearch("");
    setError(null);
    setNewFirst("");
    setNewLast("");
    setNewEmail("");
    setNewInvite(true);
    setNewEdited(false);
  }

  /** Suchtext „Stefan Huber“ als Vor- und Nachname vorschlagen, bis selbst getippt wird. */
  function handleSearchChange(value: string) {
    setSearch(value);
    if (newEdited) return;
    const parts = value.trim().split(/\s+/).filter(Boolean);
    setNewFirst(parts.length > 1 ? parts.slice(0, -1).join(" ") : (parts[0] ?? ""));
    setNewLast(parts.length > 1 ? parts[parts.length - 1]! : "");
  }

  function handleCreate() {
    if (!projectId) {
      setError(t("projects.members.selectProjectFirst"));
      return;
    }
    const email = newEmail.trim();
    if (newInvite && !email) {
      setError(t("projects.members.emailRequired"));
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const result = await createPersonAndAddMember({
          project_id: projectId,
          first_name: newFirst,
          last_name: newLast,
          email: email || null,
          invite: newInvite && Boolean(email),
          member_role: memberRole,
          vendor_id: memberRole === "external" ? vendorId || null : null,
        });
        if (result.accountError) {
          appToast.error(t("projects.members.accountFailed", { code: result.accountError }));
        }
        router.refresh();
        handleOpenChange(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("projects.members.actionError"));
      }
    });
  }

  function handleOpenChange(next: boolean) {
    if (!next) resetForm();
    onOpenChange(next);
  }

  function handleAdd(employeeId: string) {
    if (!projectId) {
      setError(t("projects.members.selectProjectFirst"));
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await addProjectMember({
          project_id: projectId,
          employee_id: employeeId,
          member_role: memberRole,
          vendor_id: memberRole === "external" ? vendorId || null : null,
        });
        router.refresh();
        handleOpenChange(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : t("projects.members.actionError"));
      }
    });
  }

  return (
    <CreateSideSheet open={open} onOpenChange={handleOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("projects.members.addMember")}</SheetTitle>
        <SheetDescription>{t("projects.members.pageSubtitle")}</SheetDescription>
      </SheetHeader>
      <ModalDialogBody variant="form" inset="sheet">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className={formDialogFieldStackClass}>
              <label htmlFor="pm-add-project" className="text-sm font-medium">
                {t("projects.members.colProject")}
              </label>
              <NativeSelect
                id="pm-add-project"
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className={formDialogControlClass}
                disabled={pending}
              >
                <option value="">{t("projects.members.selectProject")}</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.code ? `${project.code} — ` : ""}
                    {project.name}
                    {!project.isActive ? ` (${t("projects.detail.archived")})` : ""}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className={formDialogFieldStackClass}>
              <label htmlFor="pm-add-role" className="text-sm font-medium">
                {t("projects.members.role.label")}
              </label>
              <NativeSelect
                id="pm-add-role"
                value={memberRole}
                onChange={(e) => {
                  const nextRole = e.target.value;
                  setMemberRole(nextRole);
                  if (nextRole !== "external") setVendorId("");
                }}
                className={formDialogControlClass}
                disabled={pending}
              >
                {PROJECT_MEMBER_ROLE_VALUES.map((role) => (
                  <option key={role} value={role}>
                    {t(`projects.members.role.${memberRoleI18nKey(role)}`)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          {memberRole === "external" ? (
            <div className={`${formDialogFieldStackClass} mt-4`}>
              <label htmlFor="pm-add-vendor" className="text-sm font-medium">
                {t("projects.members.colVendor")}
              </label>
              <NativeSelect
                id="pm-add-vendor"
                value={vendorId}
                onChange={(e) => setVendorId(e.target.value)}
                className={formDialogControlClass}
                disabled={pending}
              >
                <option value="">{t("projects.members.selectVendor")}</option>
                {vendors.map((vendor) => (
                  <option key={vendor.id} value={vendor.id}>
                    {vendor.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ) : null}

          <div className={`${formDialogFieldStackClass} mt-4`}>
            <label htmlFor="pm-add-search" className="text-sm font-medium">
              {t("projects.members.addEmployee")}
            </label>
            <Input
              id="pm-add-search"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t("projects.members.addEmployeeSearchPlaceholder")}
              className={formDialogControlClass}
              disabled={pending || !projectId}
            />
          </div>

          {!projectId ? (
            <p className="mt-3 text-sm text-muted-foreground">{t("projects.members.selectProjectFirst")}</p>
          ) : (
            <div className="mt-3 space-y-1">
              <p className="text-xs text-muted-foreground">
                {matches.length > 0
                  ? t("projects.members.matches", { count: matches.length })
                  : t("projects.members.noMatches")}
              </p>
              <ul className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-[var(--shell-border-subtle)] p-2">
                {matches.map((employee) => (
                  <li
                    key={employee.id}
                    className="flex items-center justify-between gap-2 rounded px-2 py-1.5 hover:bg-muted/50"
                  >
                    <span className="min-w-0 truncate text-sm">
                      {employeeLabel(employee, t("projects.members.inactive"))}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => handleAdd(employee.id)}
                    >
                      {t("projects.members.add")}
                    </Button>
                  </li>
                ))}
              </ul>
              {matches.length === 0 && search.trim() ? (
                <div
                  data-testid="pm-add-new-person"
                  className="mt-3 space-y-3 rounded-lg border border-dashed border-[var(--theme-link)] p-3"
                >
                  <div>
                    <p className="text-sm font-medium">{t("projects.members.newPerson")}</p>
                    <p className="text-xs text-muted-foreground">{t("projects.members.newPersonHint")}</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className={formDialogFieldStackClass}>
                      <label htmlFor="pm-new-first" className="text-sm font-medium">
                        {t("projects.members.firstName")}
                      </label>
                      <Input
                        id="pm-new-first"
                        value={newFirst}
                        onChange={(e) => {
                          setNewEdited(true);
                          setNewFirst(e.target.value);
                        }}
                        className={formDialogControlClass}
                        disabled={pending}
                      />
                    </div>
                    <div className={formDialogFieldStackClass}>
                      <label htmlFor="pm-new-last" className="text-sm font-medium">
                        {t("projects.members.lastName")}
                      </label>
                      <Input
                        id="pm-new-last"
                        value={newLast}
                        onChange={(e) => {
                          setNewEdited(true);
                          setNewLast(e.target.value);
                        }}
                        className={formDialogControlClass}
                        disabled={pending}
                      />
                    </div>
                  </div>
                  <div className={formDialogFieldStackClass}>
                    <label htmlFor="pm-new-email" className="text-sm font-medium">
                      {t("projects.members.emailOptional")}
                    </label>
                    <Input
                      id="pm-new-email"
                      type="email"
                      inputMode="email"
                      autoComplete="off"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      className={formDialogControlClass}
                      disabled={pending}
                    />
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={newInvite}
                      onChange={(e) => setNewInvite(e.target.checked)}
                      disabled={pending}
                      className="size-4"
                    />
                    {t("projects.members.inviteAccount")}
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    disabled={pending || !newFirst.trim() || !newLast.trim() || (newInvite && !newEmail.trim())}
                    onClick={handleCreate}
                  >
                    {t("projects.members.createAndAdd")}
                  </Button>
                </div>
              ) : null}
            </div>
          )}

          {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
      </ModalDialogBody>
      <SheetFooter className={formDialogFooterClass}>
        <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={pending}>
          {t("common.cancel")}
        </Button>
      </SheetFooter>
    </CreateSideSheet>
  );
}
