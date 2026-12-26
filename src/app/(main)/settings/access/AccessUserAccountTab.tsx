"use client";

import { LockIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { EmployeeFormDialog } from "@/components/hr/EmployeeFormDialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useT } from "@/i18n/useT";
import type { EmployeeFormOptions } from "@/lib/hr/load-employee-form-options.server";
import { splitDisplayNameForEmployee } from "@/lib/hr/split-display-name-for-employee";
import { Routes } from "@/lib/routes";
import type { ManagedUserDetail } from "@/lib/settings/managed-user-admin.types";
import {
  resolveManagedUserErrorMessage,
  useManagedUserActionRunner,
} from "@/lib/settings/use-managed-user-action-runner";
import { updateManagedUserEmail, updateManagedUserProfile } from "./actions";
import { AccessUserAvatarField } from "./AccessUserAvatarField";

const DISPLAY_NAME_MAX_LENGTH = 200;
const EMAIL_MAX_LENGTH = 320;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

const EMPTY_EMPLOYEE_FORM_OPTIONS: EmployeeFormOptions = {
  departments: [],
  locations: [],
  managers: [],
  costCenters: [],
  suggestedEmployeeNumber: null,
};

type Props = {
  user: ManagedUserDetail;
  employeeFormOptions?: EmployeeFormOptions | null;
};

function normalizeEmail(value: string): string {
  return value.trim().toLocaleLowerCase();
}

export function AccessUserAccountTab({ user, employeeFormOptions = null }: Props) {
  const t = useT();
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);
  const { runManagedUserAction, partialFailure, dismissPartialFailure } =
    useManagedUserActionRunner();

  const [displayName, setDisplayName] = useState(user.displayName ?? "");
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [displayNamePending, setDisplayNamePending] = useState(false);

  const [email, setEmail] = useState(user.email ?? "");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailPending, setEmailPending] = useState(false);
  const [createEmployeeOpen, setCreateEmployeeOpen] = useState(false);
  const formOptions = employeeFormOptions ?? EMPTY_EMPLOYEE_FORM_OPTIONS;
  const createPrefill = useMemo(() => {
    const names = splitDisplayNameForEmployee(user.displayName ?? "");
    return {
      first_name: names.first_name,
      last_name: names.last_name,
      email: user.email ?? "",
      work_email: user.email ?? "",
    };
  }, [user.displayName, user.email]);

  useEffect(() => {
    setDisplayName(user.displayName ?? "");
    setDisplayNameError(null);
  }, [user.id, user.displayName]);

  useEffect(() => {
    setEmail(user.email ?? "");
    setEmailError(null);
  }, [user.id, user.email]);

  const displayNameDirty = displayName.trim() !== (user.displayName ?? "").trim();
  const emailDirty = normalizeEmail(email) !== normalizeEmail(user.email ?? "");

  async function submitDisplayName() {
    const trimmed = displayName.trim();
    if (!trimmed || trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
      setDisplayNameError(t("settings.access.errors.display_name_invalid"));
      return;
    }
    setDisplayNameError(null);
    setDisplayNamePending(true);
    try {
      const result = await runManagedUserAction(
        () => updateManagedUserProfile(user.id, { displayName: trimmed }),
        { successMessage: t("settings.access.account.displayNameSaved"), errorMessage },
      );
      if (result.status === "error") setDisplayNameError(errorMessage(result.code));
    } finally {
      setDisplayNamePending(false);
    }
  }

  async function submitEmail() {
    const trimmed = normalizeEmail(email);
    if (trimmed.length <= 3 || trimmed.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(trimmed)) {
      setEmailError(t("settings.access.errors.email_invalid"));
      return;
    }
    setEmailError(null);
    setEmailPending(true);
    try {
      const result = await runManagedUserAction(() => updateManagedUserEmail(user.id, trimmed), {
        successMessage: t("settings.access.account.emailSaved"),
        errorMessage,
      });
      if (result.status === "error") setEmailError(errorMessage(result.code));
    } finally {
      setEmailPending(false);
    }
  }

  if (user.guestOf) {
    // Gast: Name, E-Mail und Bild gehören zum Konto der Stammfirma (B-13).
    return (
      <div className="flex flex-col gap-6">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="access-account-display-name">
              {t("settings.access.account.displayNameLabel")}
            </FieldLabel>
            <FieldContent>
              <div className="relative">
                <Input id="access-account-display-name" value={user.displayName ?? ""} readOnly disabled />
                <LockIcon aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
            </FieldContent>
          </Field>
          <Field>
            <FieldLabel htmlFor="access-account-email">
              {t("settings.access.account.emailLabel")}
            </FieldLabel>
            <FieldContent>
              <div className="relative">
                <Input id="access-account-email" type="email" value={user.email ?? ""} readOnly disabled />
                <LockIcon aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
              <FieldDescription>
                {t("settings.access.guest.accountNote", { tenant: user.guestOf.tenantName })}
              </FieldDescription>
            </FieldContent>
          </Field>
        </FieldGroup>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AccessUserAvatarField user={user} />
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

      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submitDisplayName();
        }}
      >
        <FieldGroup>
          <Field data-invalid={displayNameError ? true : undefined}>
            <FieldLabel htmlFor="access-account-display-name">
              {t("settings.access.account.displayNameLabel")}
            </FieldLabel>
            <FieldContent>
              <Input
                id="access-account-display-name"
                value={displayName}
                aria-invalid={displayNameError ? true : undefined}
                disabled={displayNamePending}
                maxLength={DISPLAY_NAME_MAX_LENGTH}
                onChange={(event) => setDisplayName(event.target.value)}
              />
              <FieldDescription>
                {t("settings.access.account.displayNameDescription")}
              </FieldDescription>
              {displayNameError ? <FieldError>{displayNameError}</FieldError> : null}
            </FieldContent>
          </Field>
        </FieldGroup>
        <div>
          <Button type="submit" disabled={!displayNameDirty || displayNamePending}>
            {displayNamePending ? <Spinner /> : null}
            {t("settings.access.account.displayNameSave")}
          </Button>
        </div>
      </form>

      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void submitEmail();
        }}
      >
        <FieldGroup>
          <Field data-invalid={emailError ? true : undefined}>
            <FieldLabel htmlFor="access-account-email">
              {t("settings.access.account.emailLabel")}
            </FieldLabel>
            <FieldContent>
              <Input
                id="access-account-email"
                type="email"
                value={email}
                aria-invalid={emailError ? true : undefined}
                disabled={emailPending}
                maxLength={EMAIL_MAX_LENGTH}
                onChange={(event) => setEmail(event.target.value)}
              />
              <FieldDescription>{t("settings.access.account.emailDescription")}</FieldDescription>
              {emailError ? <FieldError>{emailError}</FieldError> : null}
            </FieldContent>
          </Field>
        </FieldGroup>
        <div>
          <Button type="submit" disabled={!emailDirty || emailPending}>
            {emailPending ? <Spinner /> : null}
            {t("settings.access.account.emailSave")}
          </Button>
        </div>
      </form>

      {user.employeeId ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium">{t("settings.access.account.employeeTitle")}</p>
          <p className="text-sm text-muted-foreground">
            {t("settings.access.account.employeeDescription")}
          </p>
          <ButtonLink
            href={Routes.hr.employee(user.employeeId)}
            variant="outline"
            className="w-fit"
          >
            {t("settings.access.account.employeeLink")}
          </ButtonLink>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium">{t("settings.access.account.employeeTitle")}</p>
          <p className="text-sm text-muted-foreground">
            {t("settings.access.account.employeeCreateDescription")}
          </p>
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => setCreateEmployeeOpen(true)}
          >
            {t("settings.access.account.employeeCreate")}
          </Button>
          <EmployeeFormDialog
            open={createEmployeeOpen}
            onOpenChange={setCreateEmployeeOpen}
            mode="create"
            linkUserId={user.id}
            createPrefill={createPrefill}
            departments={formOptions.departments}
            locations={formOptions.locations}
            managers={formOptions.managers}
            costCenters={formOptions.costCenters}
            suggestedEmployeeNumber={formOptions.suggestedEmployeeNumber}
          />
        </div>
      )}
    </div>
  );
}
