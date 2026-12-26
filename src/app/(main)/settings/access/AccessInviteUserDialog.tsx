"use client";

import { useEffect, useState, type FormEvent } from "react";
import { XIcon } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import type { ManagedRole } from "@/lib/settings/managed-user-admin.types";
import {
  resolveManagedUserErrorMessage,
  useManagedUserActionRunner,
} from "@/lib/settings/use-managed-user-action-runner";
import { formDialogFooterClass } from "@/lib/ui/dialog-form-patterns";
import { inviteManagedUserAction } from "./actions";

const DISPLAY_NAME_MAX_LENGTH = 200;
const EMAIL_MAX_LENGTH = 320;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: ManagedRole[];
  onCreated: (userId: string) => void;
};

function normalizeEmail(value: string): string {
  return value.trim().toLocaleLowerCase();
}

export function AccessInviteUserDialog({
  open,
  onOpenChange,
  roles,
  onCreated,
}: Props) {
  const t = useT();
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);
  const { runManagedUserAction, pending } = useManagedUserActionRunner();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [recoveryLink, setRecoveryLink] = useState<string | null>(null);
  const [recoveryCopied, setRecoveryCopied] = useState(false);

  useEffect(() => {
    if (open) return;
    setDisplayName("");
    setEmail("");
    setRoleIds([]);
    setDisplayNameError(null);
    setEmailError(null);
    setRoleError(null);
    setRecoveryLink(null);
    setRecoveryCopied(false);
  }, [open]);

  const roleById = new Map(roles.map((role) => [role.id, role]));
  const availableRoles = roles.filter((role) => !roleIds.includes(role.id));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (recoveryLink) {
      onOpenChange(false);
      return;
    }

    const trimmedName = displayName.trim();
    const trimmedEmail = normalizeEmail(email);
    let valid = true;
    if (!trimmedName || trimmedName.length > DISPLAY_NAME_MAX_LENGTH) {
      setDisplayNameError(t("settings.access.errors.display_name_invalid"));
      valid = false;
    } else {
      setDisplayNameError(null);
    }
    if (
      trimmedEmail.length <= 3 ||
      trimmedEmail.length > EMAIL_MAX_LENGTH ||
      !EMAIL_PATTERN.test(trimmedEmail)
    ) {
      setEmailError(t("settings.access.errors.email_invalid"));
      valid = false;
    } else {
      setEmailError(null);
    }
    if (roleIds.length === 0) {
      setRoleError(t("settings.access.errors.role_required"));
      valid = false;
    } else {
      setRoleError(null);
    }
    if (!valid) return;

    const result = await runManagedUserAction(
      () =>
        inviteManagedUserAction({
          displayName: trimmedName,
          email: trimmedEmail,
          roleIds,
        }),
      {
        successMessage: t("settings.access.invite.success"),
        recoveryLinkSuccessMessage: t("settings.access.invite.successWithLink"),
        errorMessage,
      },
    );
    if (result.status !== "ok") return;
    if (result.userId) onCreated(result.userId);
    if (result.recoveryLink) {
      setRecoveryLink(result.recoveryLink);
      setRecoveryCopied(false);
      return;
    }
    onOpenChange(false);
  }

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("settings.access.invite.dialogTitle")}</SheetTitle>
        <SheetDescription>
          {t("settings.access.invite.dialogDescription")}
        </SheetDescription>
      </SheetHeader>
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        <ModalDialogBody variant="form" inset="sheet" innerClassName="gap-3">
            {recoveryLink ? (
              <div className="flex flex-col gap-3">
                <Alert>
                  <AlertDescription>
                    {t("settings.access.security.recoveryLinkHint")}
                  </AlertDescription>
                </Alert>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  onClick={() => {
                    void navigator.clipboard.writeText(recoveryLink).then(
                      () => setRecoveryCopied(true),
                      () => setRecoveryCopied(false),
                    );
                  }}
                >
                  {recoveryCopied
                    ? t("settings.access.security.recoveryLinkCopied")
                    : t("settings.access.security.recoveryLinkCopy")}
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <FieldGroup>
                  <Field data-invalid={displayNameError ? true : undefined}>
                    <FieldLabel htmlFor="access-invite-display-name">
                      {t("settings.access.account.displayNameLabel")}
                    </FieldLabel>
                    <FieldContent>
                      <Input
                        id="access-invite-display-name"
                        value={displayName}
                        maxLength={DISPLAY_NAME_MAX_LENGTH}
                        aria-invalid={displayNameError ? true : undefined}
                        onChange={(event) => setDisplayName(event.target.value)}
                      />
                      <FieldDescription>
                        {t("settings.access.account.displayNameDescription")}
                      </FieldDescription>
                      {displayNameError ? <FieldError>{displayNameError}</FieldError> : null}
                    </FieldContent>
                  </Field>
                  <Field data-invalid={emailError ? true : undefined}>
                    <FieldLabel htmlFor="access-invite-email">
                      {t("settings.access.account.emailLabel")}
                    </FieldLabel>
                    <FieldContent>
                      <Input
                        id="access-invite-email"
                        type="email"
                        value={email}
                        maxLength={EMAIL_MAX_LENGTH}
                        aria-invalid={emailError ? true : undefined}
                        onChange={(event) => setEmail(event.target.value)}
                      />
                      <FieldDescription>
                        {t("settings.access.account.emailDescription")}
                      </FieldDescription>
                      {emailError ? <FieldError>{emailError}</FieldError> : null}
                    </FieldContent>
                  </Field>
                </FieldGroup>
                <section className="flex flex-col gap-3">
                  <div>
                    <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
                      {t("settings.access.roles.title")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {t("settings.access.invite.rolesHint")}
                    </p>
                  </div>
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    aria-label={t("settings.access.roles.title")}
                  >
                    {roleIds.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        {t("settings.access.roles.none")}
                      </p>
                    ) : (
                      roleIds.map((roleId) => {
                        const roleName = roleById.get(roleId)?.name ?? roleId;
                        return (
                          <Badge key={roleId} variant="outline" className="gap-1 py-0.5 pr-1">
                            <span className="truncate">{roleName}</span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              className="size-4 rounded-full p-0 hover:bg-destructive/10 hover:text-destructive"
                              aria-label={t("settings.access.actions.removeRoleLabel", {
                                role: roleName,
                              })}
                              onClick={() =>
                                setRoleIds((current) => current.filter((id) => id !== roleId))
                              }
                            >
                              <XIcon />
                            </Button>
                          </Badge>
                        );
                      })
                    )}
                  </div>
                  <Select
                    value={null}
                    disabled={availableRoles.length === 0}
                    onValueChange={(value) => {
                      if (!value || roleIds.includes(value)) return;
                      setRoleIds((current) => [...current, value]);
                      setRoleError(null);
                    }}
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-full"
                      aria-label={t("settings.access.roles.addPlaceholder")}
                    >
                      <SelectValue placeholder={t("settings.access.roles.addPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {availableRoles.map((role) => (
                          <SelectItem key={role.id} value={role.id}>
                            {role.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {roleError ? <FieldError>{roleError}</FieldError> : null}
                </section>
              </div>
            )}
          </ModalDialogBody>
          <SheetFooter className={formDialogFooterClass}>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              {recoveryLink ? t("common.close") : t("common.cancel")}
            </Button>
            {recoveryLink ? null : (
              <Button type="submit" disabled={pending}>
                {pending ? <Spinner /> : null}
                {t("settings.access.invite.submit")}
              </Button>
            )}
          </SheetFooter>
        </form>
    </CreateSideSheet>
  );
}
