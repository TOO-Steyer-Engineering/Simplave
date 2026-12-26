"use client";

import { useEffect, useState } from "react";
import { appToast } from "@/lib/ui/app-toast";

import { AccessUserDetailPanel } from "@/app/(main)/settings/access/AccessUserDetailPanel";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useT } from "@/i18n/useT";
import type { AccessSettingsTab } from "@/lib/settings/access-settings-url";
import type { ManagedRole } from "@/lib/settings/managed-user-admin.types";
import { resolveManagedUserErrorMessage } from "@/lib/settings/use-managed-user-action-runner";
import { financeViewDialogHeaderClass } from "@/components/finance/FinanceViewDialogParts";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { modalDialogViewContentClass } from "@/lib/ui/dialog-form-patterns";
import {
  loadEmployeeAccountDialogData,
  provisionEmployeeAccountAction,
  type EmployeeAccountDialogData,
} from "./account-actions";

const DISPLAY_NAME_MAX_LENGTH = 200;
const EMAIL_MAX_LENGTH = 320;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

type Props = {
  employeeId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function normalizeEmail(value: string): string {
  return value.trim().toLocaleLowerCase();
}

type DraftAccessTabProps = {
  roles: ManagedRole[];
  selectedRoleIds: string[];
  onChange: (roleIds: string[]) => void;
};

function DraftAccessTab({ roles, selectedRoleIds, onChange }: DraftAccessTabProps) {
  const t = useT();
  const roleById = new Map(roles.map((role) => [role.id, role]));
  const availableRoles = roles.filter((role) => !selectedRoleIds.includes(role.id));

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <div>
          <h3 className="text-sm font-medium text-[var(--shell-text-primary)]">
            {t("settings.access.roles.title")}
          </h3>
          <p className="text-xs text-muted-foreground">
            {t("dashboard.personnel.hrCore.employees.account.draftRolesHint")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" aria-label={t("settings.access.roles.title")}>
          {selectedRoleIds.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("settings.access.roles.none")}</p>
          ) : (
            selectedRoleIds.map((roleId) => (
              <Badge key={roleId} variant="outline">
                {roleById.get(roleId)?.name ?? roleId}
              </Badge>
            ))
          )}
        </div>
        <Select
          value={null}
          disabled={availableRoles.length === 0}
          onValueChange={(value) => {
            if (!value || selectedRoleIds.includes(value)) return;
            onChange([...selectedRoleIds, value]);
          }}
        >
          <SelectTrigger size="sm" className="w-56" aria-label={t("settings.access.roles.addPlaceholder")}>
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
      </section>
      <Alert>
        <AlertDescription>
          {t("dashboard.personnel.hrCore.employees.account.draftMatrixHint")}
        </AlertDescription>
      </Alert>
    </div>
  );
}

export function EmployeeAccountDialog({ employeeId, open, onOpenChange }: Props) {
  const t = useT();
  const base = "dashboard.personnel.hrCore.employees.account";
  const errorMessage = (code: string) => resolveManagedUserErrorMessage(t, code);

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<EmployeeAccountDialogData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<AccessSettingsTab>("account");

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [sendRecoveryEmail, setSendRecoveryEmail] = useState(true);
  const [displayNameError, setDisplayNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [provisionPending, setProvisionPending] = useState(false);
  const [provisionedRecoveryLink, setProvisionedRecoveryLink] = useState<string | null>(null);
  const [recoveryCopied, setRecoveryCopied] = useState(false);

  useEffect(() => {
    if (!open || !employeeId) {
      setData(null);
      setLoadError(null);
      setTab("account");
      setProvisionedRecoveryLink(null);
      setRecoveryCopied(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void loadEmployeeAccountDialogData(employeeId).then((result) => {
      if (cancelled) return;
      if (result.mode === "error") {
        setLoadError(errorMessage(result.code));
        setData(null);
      } else {
        setData(result);
        if (result.mode === "draft") {
          setDisplayName(result.displayName);
          setEmail(result.email);
          setRoleIds(result.defaultRoleIds);
          setSendRecoveryEmail(true);
          setDisplayNameError(null);
          setEmailError(null);
        }
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [open, employeeId]);

  async function handleProvision() {
    if (!employeeId || data?.mode !== "draft") return;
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
    if (!valid) return;

    setProvisionPending(true);
    try {
      const result = await provisionEmployeeAccountAction({
        employeeId,
        displayName: trimmedName,
        email: trimmedEmail,
        roleIds,
        sendRecoveryEmail,
      });
      if (result.status === "ok") {
        appToast.success(t(`${base}.provisionSuccess`));
        if (result.recoveryLink) {
          setProvisionedRecoveryLink(result.recoveryLink);
          setRecoveryCopied(false);
        }
        const refreshed = await loadEmployeeAccountDialogData(employeeId);
        if (refreshed.mode === "error") {
          setLoadError(errorMessage(refreshed.code));
        } else {
          setData(refreshed);
          setTab(result.recoveryLink ? "security" : "account");
        }
      } else {
        appToast.error(errorMessage(result.code));
      }
    } finally {
      setProvisionPending(false);
    }
  }

  const title =
    data?.mode === "active"
      ? t(`${base}.dialogTitleManage`)
      : t(`${base}.dialogTitleCreate`);

  const subtitle =
    data?.mode === "draft"
      ? t(`${base}.dialogDescriptionCreate`, { name: data.employeeName })
      : data?.mode === "active"
        ? t(`${base}.dialogDescriptionManage`, {
            name: data.user.displayName ?? data.user.email ?? data.employeeId,
          })
        : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={modalDialogViewContentClass} open={open}>
        <DialogHeader className={financeViewDialogHeaderClass}>
          <DialogTitle>{title}</DialogTitle>
          {subtitle ? <DialogDescription>{subtitle}</DialogDescription> : null}
        </DialogHeader>

        <ModalDialogBody centered={false} className="overflow-hidden px-0 py-0 sm:px-0 sm:py-0">
          {loading ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <Spinner className="size-6" />
            </div>
          ) : loadError ? (
            <div className="p-6">
              <Alert variant="destructive">
                <AlertDescription>{loadError}</AlertDescription>
              </Alert>
            </div>
          ) : data?.mode === "active" ? (
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {provisionedRecoveryLink ? (
                <div className="shrink-0 space-y-2 border-b border-[var(--shell-border-subtle)] px-6 py-4">
                  <Alert>
                    <AlertDescription className="flex flex-col gap-2">
                      <span>{t("settings.access.security.recoveryLinkHint")}</span>
                    </AlertDescription>
                  </Alert>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-fit"
                    onClick={() => {
                      void navigator.clipboard.writeText(provisionedRecoveryLink).then(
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
              ) : null}
              <AccessUserDetailPanel
                user={data.user}
                tab={tab}
                onTabChange={setTab}
                roles={data.roles}
                actorUserId={data.actorUserId}
                activeRolesManagerCount={data.activeRolesManagerCount}
              />
            </div>
          ) : data?.mode === "draft" ? (
            <Tabs
              value={tab}
              onValueChange={(value) => setTab(value as AccessSettingsTab)}
              className="min-h-0 flex-1 gap-0"
            >
              <div className="shrink-0 overflow-x-auto border-b border-[var(--shell-border-subtle)] px-4">
                <TabsList variant="line" aria-label={t("settings.access.title")}>
                  <TabsTrigger value="account">{t("settings.access.tabs.account")}</TabsTrigger>
                  <TabsTrigger value="access">{t("settings.access.tabs.access")}</TabsTrigger>
                  <TabsTrigger value="security">{t("settings.access.tabs.security")}</TabsTrigger>
                  <TabsTrigger value="audit">{t("settings.access.tabs.audit")}</TabsTrigger>
                </TabsList>
              </div>
              <ScrollArea className="min-h-0 flex-1">
                <TabsContent value="account" className="min-h-full p-4">
                  <div className="flex flex-col gap-6">
                    <FieldGroup>
                      <Field data-invalid={displayNameError ? true : undefined}>
                        <FieldLabel htmlFor="employee-account-display-name">
                          {t("settings.access.account.displayNameLabel")}
                        </FieldLabel>
                        <FieldContent>
                          <Input
                            id="employee-account-display-name"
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
                        <FieldLabel htmlFor="employee-account-email">
                          {t("settings.access.account.emailLabel")}
                        </FieldLabel>
                        <FieldContent>
                          <Input
                            id="employee-account-email"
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
                    <label className="flex items-start gap-2 text-sm">
                      <Checkbox
                        checked={sendRecoveryEmail}
                        onCheckedChange={(checked) => setSendRecoveryEmail(checked === true)}
                      />
                      <span>{t(`${base}.sendRecoveryOnCreate`)}</span>
                    </label>
                    <div>
                      <Button type="button" disabled={provisionPending} onClick={() => void handleProvision()}>
                        {provisionPending ? <Spinner /> : null}
                        {t(`${base}.provisionButton`)}
                      </Button>
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="access" className="min-h-full p-4">
                  <DraftAccessTab roles={data.roles} selectedRoleIds={roleIds} onChange={setRoleIds} />
                </TabsContent>
                <TabsContent value="security" className="min-h-full p-4">
                  <Alert>
                    <AlertDescription>{t(`${base}.draftSecurityHint`)}</AlertDescription>
                  </Alert>
                </TabsContent>
                <TabsContent value="audit" className="min-h-full p-4">
                  <Alert>
                    <AlertDescription>{t(`${base}.draftAuditHint`)}</AlertDescription>
                  </Alert>
                </TabsContent>
              </ScrollArea>
            </Tabs>
          ) : null}
        </ModalDialogBody>
      </DialogContent>
    </Dialog>
  );
}
