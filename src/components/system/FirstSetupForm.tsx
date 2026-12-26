"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { WandSparklesIcon, CopyIcon, CheckIcon } from "lucide-react";

import { useT } from "@/i18n/useT";
import { firstSetupAction } from "@/app/auth/login/first-setup-actions";
import { resolveFirstSetupErrorMessage } from "@/components/system/first-setup-errors";
import { Button } from "@/components/ui/button";
import { InstallerConfigDialogFooter } from "@/components/system/InstallerConfigDialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { PasswordStrengthMeter } from "@/components/system/PasswordStrengthMeter";
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  generateSecurePassword,
} from "@/lib/auth/password-policy";
import { cn } from "@/lib/utils";

type FirstSetupFormProps = {
  variant: "page" | "card";
  errorReturnPath?: string;
  errorMsg?: string | null;
  idPrefix?: string;
  /** Submit in Dialog-Fußleiste (Installer-Assistent Admin). */
  dialogFooter?: boolean;
};

function fieldId(prefix: string | undefined, name: string): string {
  return prefix ? `${prefix}-${name}` : name;
}

export function FirstSetupForm({
  variant,
  errorReturnPath,
  errorMsg,
  idPrefix,
  dialogFooter = false,
}: FirstSetupFormProps) {
  const t = useT();
  const router = useRouter();
  const isPage = variant === "page";

  const [password, setPassword] = React.useState("");
  const [passwordConfirm, setPasswordConfirm] = React.useState("");
  const [revealed, setRevealed] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const handleGenerate = () => {
    const generated = generateSecurePassword();
    setPassword(generated);
    setPasswordConfirm(generated);
    setRevealed(true);
    setCopied(false);
  };

  const passwordsFilled = password.length > 0 && passwordConfirm.length > 0;
  const passwordsMatch = password === passwordConfirm;
  const passwordLongEnough =
    password.length >= PASSWORD_MIN_LENGTH &&
    password.length <= PASSWORD_MAX_LENGTH;
  const showMismatch = passwordsFilled && !passwordsMatch;
  const canSubmit = passwordLongEnough && passwordsFilled && passwordsMatch;

  const handleCopy = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard kann blockiert sein; still ignorieren.
    }
  };

  const displayedError =
    submitError ??
    (errorMsg ? resolveFirstSetupErrorMessage(errorMsg, t) ?? errorMsg : null);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      setSubmitError(null);
      try {
        const result = await firstSetupAction(formData);
        if (result.status === "success") {
          router.push(result.redirectTo);
          router.refresh();
          return;
        }

        const message =
          resolveFirstSetupErrorMessage(result.error, t) ?? result.error;
        setSubmitError(message);
      } catch (error) {
        const raw = error instanceof Error ? error.message : String(error);
        setSubmitError(
          resolveFirstSetupErrorMessage(raw, t) ??
            resolveFirstSetupErrorMessage("first_setup_database_unreachable", t) ??
            raw,
        );
      }
    });
  };

  const formId = fieldId(idPrefix, "setup-form");
  const useDialogFooter = dialogFooter && !isPage;

  const submitButton = (
    <Button
      type="submit"
      variant="primary"
      className={useDialogFooter ? undefined : "installer-primary-solid w-full"}
      form={useDialogFooter ? formId : undefined}
      disabled={!canSubmit || isPending}
    >
      {isPending ? "…" : t("auth.firstSetup.submit")}
    </Button>
  );

  const form = (
    <form id={useDialogFooter ? formId : undefined} onSubmit={handleSubmit}>
      {errorReturnPath ? (
        <input type="hidden" name="errorReturnPath" value={errorReturnPath} />
      ) : null}

      <FieldGroup>
        <FieldSet>
          <FieldLegend>{t("auth.firstSetup.sectionCompany")}</FieldLegend>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={fieldId(idPrefix, "companyName")}>
                {t("auth.firstSetup.companyNameLabel")}
              </FieldLabel>
              <Input
                id={fieldId(idPrefix, "companyName")}
                name="companyName"
                type="text"
                autoComplete="organization"
                required
                minLength={2}
                placeholder={t("auth.firstSetup.companyNamePlaceholder")}
              />
            </Field>
          </FieldGroup>
        </FieldSet>

        <FieldSeparator />

        <FieldSet>
          <FieldLegend>{t("auth.firstSetup.sectionAdmin")}</FieldLegend>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={fieldId(idPrefix, "displayName")}>
                {t("auth.firstSetup.displayNameLabel")}
              </FieldLabel>
              <Input
                id={fieldId(idPrefix, "displayName")}
                name="displayName"
                type="text"
                autoComplete="name"
                required
                placeholder={t("auth.firstSetup.displayNamePlaceholder")}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor={fieldId(idPrefix, "email")}>
                {t("auth.firstSetup.emailLabel")}
              </FieldLabel>
              <Input
                id={fieldId(idPrefix, "email")}
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder={t("auth.firstSetup.emailPlaceholder")}
              />
              <FieldDescription>{t("auth.firstSetup.emailHint")}</FieldDescription>
            </Field>

            <Field>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor={fieldId(idPrefix, "password")} className="m-0">
                  {t("auth.firstSetup.passwordLabel")}
                </FieldLabel>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleGenerate}
                >
                  <WandSparklesIcon aria-hidden="true" />
                  {t("auth.firstSetup.generatePassword")}
                </Button>
              </div>
              <PasswordInput
                id={fieldId(idPrefix, "password")}
                name="password"
                autoComplete="new-password"
                required
                minLength={PASSWORD_MIN_LENGTH}
                maxLength={PASSWORD_MAX_LENGTH}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                revealed={revealed}
                onRevealedChange={setRevealed}
                showLabel={t("auth.firstSetup.showPassword")}
                hideLabel={t("auth.firstSetup.hidePassword")}
              />
              <PasswordStrengthMeter value={password} />
              <FieldDescription>{t("auth.firstSetup.passwordHint")}</FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor={fieldId(idPrefix, "passwordConfirm")}>
                {t("auth.firstSetup.passwordConfirmLabel")}
              </FieldLabel>
              <PasswordInput
                id={fieldId(idPrefix, "passwordConfirm")}
                name="passwordConfirm"
                autoComplete="new-password"
                required
                minLength={PASSWORD_MIN_LENGTH}
                maxLength={PASSWORD_MAX_LENGTH}
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
                revealed={revealed}
                onRevealedChange={setRevealed}
                showLabel={t("auth.firstSetup.showPassword")}
                hideLabel={t("auth.firstSetup.hidePassword")}
              />
              {showMismatch ? (
                <FieldDescription className="text-destructive">
                  {t("auth.firstSetup.errors.passwordMismatch")}
                </FieldDescription>
              ) : password ? (
                <FieldDescription>
                  <Button variant="outline" size="sm" type="button" onClick={handleCopy}>
                    {copied ? (
                      <CheckIcon className="size-3.5" aria-hidden="true" />
                    ) : (
                      <CopyIcon className="size-3.5" aria-hidden="true" />
                    )}
                    {copied
                      ? t("auth.firstSetup.passwordCopied")
                      : t("auth.firstSetup.copyPassword")}
                  </Button>
                </FieldDescription>
              ) : null}
            </Field>
          </FieldGroup>
        </FieldSet>

        {!useDialogFooter ? (
          <Field>{submitButton}</Field>
        ) : null}
      </FieldGroup>
    </form>
  );

  return (
    <>
      {displayedError ? (
        <div
          className={cn(
            "mb-5 rounded-lg border px-4 py-3 text-sm",
            isPage
              ? "border-[var(--status-warn-border)]/40 bg-[var(--status-warn)]/10 text-[var(--status-warn)]"
              : "ui-status ui-status--warn",
          )}
          role="alert"
        >
          <div className="font-medium">{t("auth.firstSetup.errorTitle")}</div>
          <div className="mt-1 break-words">{displayedError}</div>
        </div>
      ) : null}

      {isPage ? (
        <div className="mt-6 rounded-lg border border-white/15 bg-white p-6 text-foreground shadow-lg">
          {form}
        </div>
      ) : (
        <>
          {form}
          {useDialogFooter ? (
            <InstallerConfigDialogFooter>{submitButton}</InstallerConfigDialogFooter>
          ) : null}
        </>
      )}
    </>
  );
}
