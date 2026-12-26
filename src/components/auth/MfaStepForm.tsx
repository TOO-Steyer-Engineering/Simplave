"use client";

import * as React from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { logoutAction } from "@/app/(main)/actions/logout";
import {
  verifyLoginMfaAction,
  type VerifyMfaActionState,
} from "@/app/auth/mfa/actions";
import { Button } from "@/components/ui/button";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useT } from "@/i18n/useT";

function MfaSubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  const t = useT();

  return (
    <Button
      type="submit"
      variant="primary"
      className="installer-primary-solid w-full"
      disabled={disabled || pending}
    >
      {pending ? "…" : t("security.login.submit")}
    </Button>
  );
}

type MfaStepFormProps = {
  initialError?: string | null;
  autoFocus?: boolean;
  /** Im Login-Container: nur Code, Bestätigen und zwei dezente Textaktionen. */
  compact?: boolean;
};

export function MfaStepForm({
  initialError = null,
  autoFocus = false,
  compact = false,
}: MfaStepFormProps) {
  const t = useT();
  const [code, setCode] = React.useState("");
  const [state, formAction] = useActionState<VerifyMfaActionState, FormData>(
    verifyLoginMfaAction,
    null,
  );

  const showError = state?.error === "invalid_code" || initialError === "invalid_code";

  return (
    <>
      {compact ? null : (
        <>
          <h1 className="text-center text-xl font-semibold">{t("security.login.title")}</h1>
          <p className="mt-2 text-center text-sm text-[var(--shell-text-secondary)]">{t("security.login.subtitle")}</p>
        </>
      )}

      {showError ? (
        <div className="mt-4 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          <div className="font-medium">{t("security.login.errorTitle")}</div>
          <div className="mt-1 break-words">{t("security.login.errorInvalidCode")}</div>
        </div>
      ) : null}

      <form action={formAction} className={compact ? "space-y-5" : "mt-6 space-y-5"}>
        <input type="hidden" name="code" value={code} />

        <div className="flex flex-col items-center gap-2">
          {compact ? null : (
            <label className="text-sm font-medium text-[var(--shell-text-secondary)]" htmlFor="otp-input">
              {t("security.login.codeLabel")}
            </label>
          )}
          <InputOTP
            id="otp-input"
            maxLength={6}
            value={code}
            onChange={setCode}
            inputMode="numeric"
            autoFocus={autoFocus}
            containerClassName="justify-center"
            aria-label={t("security.login.codeLabel")}
          >
            <InputOTPGroup>
              <InputOTPSlot index={0} className="size-11 bg-white text-lg text-[var(--shell-text-primary)]" />
              <InputOTPSlot index={1} className="size-11 bg-white text-lg text-[var(--shell-text-primary)]" />
              <InputOTPSlot index={2} className="size-11 bg-white text-lg text-[var(--shell-text-primary)]" />
              <InputOTPSlot index={3} className="size-11 bg-white text-lg text-[var(--shell-text-primary)]" />
              <InputOTPSlot index={4} className="size-11 bg-white text-lg text-[var(--shell-text-primary)]" />
              <InputOTPSlot index={5} className="size-11 bg-white text-lg text-[var(--shell-text-primary)]" />
            </InputOTPGroup>
          </InputOTP>
        </div>

        <MfaSubmitButton disabled={code.length !== 6} />
      </form>

      <form action={logoutAction} className="mt-3 flex items-center justify-center gap-6">
        <button
          type="submit"
          className="border-0 bg-transparent p-0 text-sm text-[var(--shell-text-muted)]"
        >
          {compact ? t("common.cancel") : t("security.login.logout")}
        </button>
        {compact ? (
          <button type="submit" className="border-0 bg-transparent p-0 text-sm text-[var(--shell-text-muted)]">
            {t("auth.logout")}
          </button>
        ) : null}
      </form>
    </>
  );
}
