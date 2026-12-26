"use client";

import { useState } from "react";
import { Trash2Icon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Field, FieldContent, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import type { ManagedRole } from "@/lib/settings/managed-user-admin.types";
import {
  resolveManagedUserErrorMessage,
  useManagedUserActionRunner,
} from "@/lib/settings/use-managed-user-action-runner";
import { createTenantRole, deleteTenantRole, renameTenantRole } from "./actions";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: ManagedRole[];
};

export function ManageRolesDialog({ open, onOpenChange, roles }: Props) {
  const t = useT();
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);
  const { runManagedUserAction, pending, partialFailure, dismissPartialFailure } =
    useManagedUserActionRunner();

  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleError, setNewRoleError] = useState<string | null>(null);
  const [renameDrafts, setRenameDrafts] = useState<Record<string, string>>({});
  const [renameErrors, setRenameErrors] = useState<Record<string, string | null>>({});
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  function draftFor(role: ManagedRole): string {
    return renameDrafts[role.id] ?? role.name;
  }

  async function handleCreate() {
    const trimmed = newRoleName.trim();
    if (!trimmed) {
      setNewRoleError(t("settings.access.errors.role_name_invalid"));
      return;
    }
    setNewRoleError(null);
    const result = await runManagedUserAction(() => createTenantRole(trimmed), {
      successMessage: t("settings.access.roleDialog.createSuccess", { role: trimmed }),
      errorMessage,
    });
    if (result.status === "ok") setNewRoleName("");
    else if (result.status === "error") setNewRoleError(errorMessage(result.code));
  }

  async function handleRename(role: ManagedRole) {
    const trimmed = draftFor(role).trim();
    if (!trimmed) {
      setRenameErrors((prev) => ({ ...prev, [role.id]: t("settings.access.errors.role_name_invalid") }));
      return;
    }
    setRenameErrors((prev) => ({ ...prev, [role.id]: null }));
    const result = await runManagedUserAction(() => renameTenantRole(role.id, trimmed), {
      successMessage: t("settings.access.roleDialog.renameSuccess", { role: trimmed }),
      errorMessage,
    });
    if (result.status === "error") {
      setRenameErrors((prev) => ({ ...prev, [role.id]: errorMessage(result.code) }));
    }
  }

  async function handleDelete(role: ManagedRole) {
    const result = await runManagedUserAction(() => deleteTenantRole(role.id), {
      successMessage: t("settings.access.roleDialog.deleteSuccess", { role: role.name }),
      errorMessage,
    });
    if (result.status !== "error") setDeleteTargetId(null);
  }

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("settings.access.roleDialog.title")}</SheetTitle>
        <SheetDescription>{t("settings.access.roleDialog.description")}</SheetDescription>
      </SheetHeader>

      <ModalDialogBody variant="form" inset="sheet" innerClassName="gap-4">
        {partialFailure ? (
          <Alert variant="destructive">
            <AlertTitle>{t("settings.access.errors.partialFailureTitle")}</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>{partialFailure.message}</span>
              <Button type="button" variant="ghost" size="sm" onClick={dismissPartialFailure}>
                {t("common.close")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        <FieldGroup>
          <Field data-invalid={newRoleError ? true : undefined}>
            <FieldLabel htmlFor="manage-roles-new-name">
              {t("settings.access.roleDialog.createLabel")}
            </FieldLabel>
            <FieldContent>
              {/* Input defaults to w-full shrink-0 — must flex-1 in horizontal rows. */}
              <div className="flex min-w-0 items-center gap-2">
                <Input
                  id="manage-roles-new-name"
                  className="min-w-0 flex-1"
                  value={newRoleName}
                  aria-invalid={newRoleError ? true : undefined}
                  placeholder={t("settings.access.roleDialog.createPlaceholder")}
                  disabled={pending}
                  onChange={(event) => setNewRoleName(event.target.value)}
                />
                <Button
                  type="button"
                  className="shrink-0"
                  disabled={pending || !newRoleName.trim()}
                  onClick={() => void handleCreate()}
                >
                  {t("settings.access.roleDialog.createButton")}
                </Button>
              </div>
              {newRoleError ? <FieldError>{newRoleError}</FieldError> : null}
            </FieldContent>
          </Field>
        </FieldGroup>

        {roles.length === 0 ? (
          <Empty className="border border-[var(--shell-border-subtle)]">
            <EmptyHeader>
              <EmptyTitle>{t("settings.access.roleDialog.emptyTitle")}</EmptyTitle>
              <EmptyDescription>{t("settings.access.roleDialog.emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex max-h-[min(18rem,50dvh)] flex-col gap-2 overflow-x-hidden overflow-y-auto overscroll-contain pr-1">
            {roles.map((role) => {
              const canDelete =
                !role.isSystem && role.assignmentCount === 0 && role.permissionCount === 0;
              const renameError = renameErrors[role.id];
              return (
                <li
                  key={role.id}
                  className="flex flex-col gap-2 rounded-[5px] border border-[var(--shell-border-subtle)] p-3"
                >
                  <Input
                    value={draftFor(role)}
                    disabled={role.isSystem || pending}
                    aria-label={t("settings.access.roleDialog.renamePlaceholder")}
                    aria-invalid={renameError ? true : undefined}
                    onChange={(event) =>
                      setRenameDrafts((prev) => ({ ...prev, [role.id]: event.target.value }))
                    }
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    {role.isSystem ? (
                      <Badge variant="outline">{t("settings.access.roleDialog.systemBadge")}</Badge>
                    ) : null}
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={role.isSystem || pending || draftFor(role).trim() === role.name}
                        onClick={() => void handleRename(role)}
                      >
                        {t("settings.access.roleDialog.renameButton")}
                      </Button>
                      <AlertDialog
                        open={deleteTargetId === role.id}
                        onOpenChange={(nextOpen) => setDeleteTargetId(nextOpen ? role.id : null)}
                      >
                        <AlertDialogTrigger
                          aria-label={t("settings.access.roleDialog.deleteButton")}
                          render={
                            <Button
                              type="button"
                              variant="destructive"
                              size="icon-sm"
                              disabled={!canDelete || pending}
                            />
                          }
                        >
                          <Trash2Icon />
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              {t("settings.access.roleDialog.deleteConfirmTitle")}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              {t("settings.access.roleDialog.deleteConfirmDescription", {
                                role: role.name,
                              })}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel disabled={pending}>
                              {t("common.cancel")}
                            </AlertDialogCancel>
                            <AlertDialogAction
                              variant="destructive"
                              disabled={pending}
                              onClick={() => void handleDelete(role)}
                            >
                              {pending ? <Spinner /> : null}
                              {t("settings.access.roleDialog.deleteConfirmAction")}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                  {renameError ? (
                    <p className="text-xs text-destructive">{renameError}</p>
                  ) : null}
                  {!role.isSystem && !canDelete ? (
                    <p className="text-xs text-muted-foreground">
                      {role.assignmentCount > 0
                        ? t("settings.access.roleDialog.deleteBlockedAssignments")
                        : t("settings.access.roleDialog.deleteBlockedPermissions")}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </ModalDialogBody>
    </CreateSideSheet>
  );
}
