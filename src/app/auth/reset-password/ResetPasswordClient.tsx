"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { AuthFlowShell } from "@/components/auth/AuthFlowShell";
import { buttonClasses } from "@/components/ui/button-classes";
import { PasswordStrengthMeter } from "@/components/system/PasswordStrengthMeter";
import { PasswordInput } from "@/components/ui/password-input";
import { useT } from "@/i18n/useT";
import { createClient } from "@/lib/database/browser";
import {
  PASSWORD_MIN_LENGTH,
  validatePasswordPolicy,
} from "@/lib/auth/password-policy";
import { Routes } from "@/lib/routes";

type Phase = "confirm" | "verifying" | "ready" | "success" | "invalid";

function parseHashParams(hash: string): URLSearchParams {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  return new URLSearchParams(raw);
}

export default function ResetPasswordClient() {
  const t = useT();
  const router = useRouter();
  const [phase, setPhase] = React.useState<Phase>("verifying");
  const [password, setPassword] = React.useState("");
  const [passwordConfirm, setPasswordConfirm] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function consumeRecoveryToken(tokenHash: string) {
    const supabase = createClient();
    const { error: verifyError } = await supabase.auth.verifyOtp({
      type: "recovery",
      token_hash: tokenHash,
    });
    if (verifyError) throw verifyError;
    window.history.replaceState({}, "", window.location.pathname);
    setPhase("ready");
  }

  React.useEffect(() => {
    let cancelled = false;
    async function establishSession() {
      const supabase = createClient();
      const url = new URL(window.location.href);
      const tokenHash = url.searchParams.get("token_hash");
      const type = url.searchParams.get("type");
      const code = url.searchParams.get("code");
      const hashParams = parseHashParams(window.location.hash);
      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");

      try {
        if (tokenHash && type === "recovery") {
          if (!cancelled) setPhase("confirm");
          return;
        } else if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
        } else if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) throw sessionError;
        } else {
          const { data } = await supabase.auth.getSession();
          if (!data.session) throw new Error("missing_session");
        }

        if (!cancelled) {
          // Clean sensitive tokens from the address bar after session is set.
          window.history.replaceState({}, "", url.pathname);
          setPhase("ready");
        }
      } catch {
        if (!cancelled) setPhase("invalid");
      }
    }
    void establishSession();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleConfirm() {
    const tokenHash = new URL(window.location.href).searchParams.get("token_hash");
    if (!tokenHash) {
      setPhase("invalid");
      return;
    }
    setPhase("verifying");
    try {
      await consumeRecoveryToken(tokenHash);
    } catch {
      setPhase("invalid");
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const policy = validatePasswordPolicy(password);
    if (policy === "too_short") {
      setError(t("auth.resetPassword.errorPasswordTooShort"));
      return;
    }
    if (policy === "too_long") {
      setError(t("auth.resetPassword.errorPasswordTooLong"));
      return;
    }
    if (password !== passwordConfirm) {
      setError(t("auth.resetPassword.errorPasswordMismatch"));
      return;
    }

    setPending(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(t("auth.resetPassword.errorUpdateFailed"));
        return;
      }
      await supabase.auth.signOut();
      setPhase("success");
    } catch {
      setError(t("auth.resetPassword.errorUpdateFailed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthFlowShell>
      <h1 className="text-center text-xl font-semibold text-[var(--shell-text-primary)]">
        {t("auth.resetPassword.title")}
      </h1>
      <p className="mt-2 text-center text-sm text-[var(--shell-text-secondary)]">{t("auth.resetPassword.subtitle")}</p>

      {phase === "confirm" ? (
        <div className="mt-6 space-y-4">
          <p className="text-center text-sm text-[var(--shell-text-secondary)]">{t("auth.resetPassword.confirmHint")}</p>
          <button
            type="button"
            className={buttonClasses({ variant: "primary", className: "installer-primary-solid w-full" })}
            onClick={() => void handleConfirm()}
          >
            {t("auth.resetPassword.confirmContinue")}
          </button>
        </div>
      ) : null}

      {phase === "verifying" ? (
        <p className="mt-6 text-center text-sm text-[var(--shell-text-secondary)]">{t("auth.resetPassword.verifying")}</p>
      ) : null}

      {phase === "invalid" ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
            {t("auth.resetPassword.errorInvalidLink")}
          </div>
          <Link
            href={Routes.auth.login}
            className={buttonClasses({ variant: "primary", className: "installer-primary-solid w-full" })}
          >
            {t("auth.resetPassword.goToLogin")}
          </Link>
        </div>
      ) : null}

      {phase === "success" ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3 py-2 text-sm text-[var(--status-ok-fg)]">
            {t("auth.resetPassword.success")}
          </div>
          <button
            type="button"
            className={buttonClasses({ variant: "primary", className: "installer-primary-solid w-full" })}
            onClick={() => router.push(Routes.auth.login)}
          >
            {t("auth.resetPassword.goToLogin")}
          </button>
        </div>
      ) : null}

      {phase === "ready" ? (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error ? (
            <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
              {error}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[var(--shell-text-primary)]" htmlFor="reset-password">
              {t("auth.resetPassword.passwordLabel")}
            </label>
            <PasswordInput
              id="reset-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={PASSWORD_MIN_LENGTH}
              required
            />
            <PasswordStrengthMeter value={password} />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[var(--shell-text-primary)]" htmlFor="reset-password-confirm">
              {t("auth.resetPassword.passwordConfirmLabel")}
            </label>
            <PasswordInput
              id="reset-password-confirm"
              value={passwordConfirm}
              onChange={(event) => setPasswordConfirm(event.target.value)}
              autoComplete="new-password"
              minLength={PASSWORD_MIN_LENGTH}
              required
            />
          </div>
          <button
            type="submit"
            disabled={pending}
            className={buttonClasses({
              variant: "primary",
              className: "installer-primary-solid w-full",
            })}
          >
            {pending ? "…" : t("auth.resetPassword.submit")}
          </button>
        </form>
      ) : null}
    </AuthFlowShell>
  );
}
