"use client";

import * as React from "react";
import Link from "next/link";
import { useFormStatus } from "react-dom";

import type { LoginActionState } from "@/app/auth/login/actions";
import { AUTH_FLOW_FIELD_CLASS } from "@/components/auth/auth-flow-styles";
import { PasskeyLoginButton } from "@/components/auth/PasskeyLoginButton";
import { buttonClasses } from "@/components/ui/button-classes";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";

function LoginSubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();

  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonClasses({
        variant: "primary",
        className: "installer-primary-solid w-full",
      })}
    >
      {pending ? "…" : t("auth.login.submit")}
    </button>
  );
}

type LoginCredentialsFormProps = {
  formAction: (payload: FormData) => void;
  error?: string | null;
  sessionExpiredKey?: "errorSessionExpiredInactivity" | "errorSessionExpiredTimebox" | null;
  nextPath?: string | null;
  hideSubmit?: boolean;
  onPasskeyResult?: (state: LoginActionState) => void;
};

/** Fehlercodes aus den Login-Actions → Übersetzungsschlüssel unter auth.login. */
const LOGIN_ERROR_KEYS: Record<string, string> = {
  missing_fields: "errorMissingFields",
  unknown_user: "errorUnknownUser",
  account_inactive: "errorAccountInactive",
  invalid_credentials: "errorInvalidCredentials",
  passkey_failed: "errorPasskeyFailed",
  passkey_unknown: "errorPasskeyUnknown",
  passkey_unsupported_host: "errorPasskeyUnsupportedHost",
};

export function LoginCredentialsForm({
  formAction,
  error,
  sessionExpiredKey = null,
  nextPath = null,
  hideSubmit = false,
  onPasskeyResult,
}: LoginCredentialsFormProps) {
  const t = useT();
  // Unkontrollierte Felder: Wer vor dem Laden der Seite tippt, verliert sonst die Eingabe,
  // weil React beim Hydrieren den leeren Startwert setzt. Der State folgt nur für den Link.
  const [email, setEmail] = React.useState("");
  const emailRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (emailRef.current?.value) setEmail(emailRef.current.value);
  }, []);

  return (
    <>
      <h1 className="text-center text-xl font-semibold text-[var(--shell-text-primary)]">{t("auth.login.title")}</h1>

      {sessionExpiredKey ? (
        <div className="mt-4 rounded-lg border border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)] px-3 py-2 text-sm text-[var(--theme-ink)]">
          {t(`auth.login.${sessionExpiredKey}`)}
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          <div className="font-medium">{t("auth.login.errorTitle")}</div>
          <div className="mt-1 break-words">
            {LOGIN_ERROR_KEYS[error]
              ? t(`auth.login.${LOGIN_ERROR_KEYS[error]}`)
              : decodeURIComponent(error)}
          </div>
        </div>
      ) : null}

      <form action={formAction} onSubmit={() => onPasskeyResult?.(null)} className="mt-6 space-y-4">
        {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
        <div className="space-y-1">
          <label className="text-sm font-medium text-[var(--shell-text-secondary)]" htmlFor="email">
            E-Mail
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="username webauthn"
            className={AUTH_FLOW_FIELD_CLASS}
            ref={emailRef}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-[var(--shell-text-secondary)]" htmlFor="password">
            {t("auth.login.passwordLabel")}
          </label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            required
            showLabel={t("auth.firstSetup.showPassword")}
            hideLabel={t("auth.firstSetup.hidePassword")}
            className={AUTH_FLOW_FIELD_CLASS}
          />
          <div className="flex justify-end">
            {/* Feste Farbe: die Auth-Karte ist auch im Dunkelmodus hell. */}
            <Link
              href={email ? `${Routes.auth.forgotPassword}?email=${encodeURIComponent(email)}` : Routes.auth.forgotPassword}
              className="text-sm font-medium text-[var(--installer-link,#2f5d8a)] underline underline-offset-2"
            >
              {t("auth.login.forgotPassword")}
            </Link>
          </div>
        </div>

        {hideSubmit ? null : <LoginSubmitButton />}
        {hideSubmit || !onPasskeyResult ? null : (
          <PasskeyLoginButton nextPath={nextPath} onResult={onPasskeyResult} />
        )}
      </form>
    </>
  );
}
