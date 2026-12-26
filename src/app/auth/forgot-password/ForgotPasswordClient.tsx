"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useFormStatus } from "react-dom";

import { AuthFlowShell } from "@/components/auth/AuthFlowShell";
import { AUTH_FLOW_FIELD_CLASS } from "@/components/auth/auth-flow-styles";
import { buttonClasses } from "@/components/ui/button-classes";
import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";
import { Routes } from "@/lib/routes";

import { requestPasswordResetAction, type ForgotPasswordState } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();
  return (
    <button type="submit" disabled={pending} className={buttonClasses({ variant: "primary", className: "installer-primary-solid w-full" })}>
      {pending ? "…" : t("auth.forgotPassword.submit")}
    </button>
  );
}

// Die Auth-Karte ist in beiden Themes hell; --theme-link würde im Dunkelmodus zu hell.
const LINK_CLASS = "text-sm font-medium text-[var(--installer-link,#2f5d8a)] underline underline-offset-2";

export default function ForgotPasswordClient() {
  const t = useT();
  const sp = useSearchParams();
  const [state, formAction] = React.useActionState<ForgotPasswordState, FormData>(requestPasswordResetAction, null);
  const sent = state && "sent" in state ? state : null;

  return (
    <AuthFlowShell>
      {sent ? (
        <div className="space-y-4 text-center">
          <h1 className="text-xl font-semibold text-[var(--shell-text-primary)]">{t("auth.forgotPassword.sentTitle")}</h1>
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("auth.forgotPassword.sentBody", { email: sent.email })}</p>
          <p className="rounded-lg bg-[var(--color-neutral-100)] px-3 py-2 text-left text-sm text-[var(--shell-text-secondary)]">{t("auth.forgotPassword.sentHint")}</p>
          <Link href={Routes.auth.login} className={`inline-block ${LINK_CLASS}`}>
            {t("auth.forgotPassword.backToLogin")}
          </Link>
        </div>
      ) : (
        <>
          <h1 className="text-center text-xl font-semibold text-[var(--shell-text-primary)]">{t("auth.forgotPassword.title")}</h1>
          <p className="mt-2 text-center text-sm text-[var(--shell-text-secondary)]">{t("auth.forgotPassword.subtitle")}</p>
          {state && "error" in state ? (
            <div role="alert" className="mt-4 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
              {t("auth.forgotPassword.errorMissingEmail")}
            </div>
          ) : null}
          <form action={formAction} className="mt-6 space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium text-[var(--shell-text-secondary)]" htmlFor="forgot-email">
                E-Mail
              </label>
              <Input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="username"
                required
                autoFocus
                defaultValue={sp.get("email") ?? ""}
                className={AUTH_FLOW_FIELD_CLASS}
              />
            </div>
            <SubmitButton />
          </form>
          <p className="mt-4 text-center">
            <Link href={Routes.auth.login} className={LINK_CLASS}>
              {t("auth.forgotPassword.backToLogin")}
            </Link>
          </p>
        </>
      )}
    </AuthFlowShell>
  );
}
