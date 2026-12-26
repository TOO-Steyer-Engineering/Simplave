"use client";

import * as React from "react";
import { KeyRound } from "lucide-react";
import {
  browserSupportsWebAuthn,
  browserSupportsWebAuthnAutofill,
  startAuthentication,
} from "@simplewebauthn/browser";

import {
  finishPasskeyLoginAction,
  startPasskeyLoginAction,
  type LoginActionState,
} from "@/app/auth/login/actions";
import { buttonClasses } from "@/components/ui/button-classes";
import { useT } from "@/i18n/useT";

type Props = {
  nextPath?: string | null;
  onResult: (state: LoginActionState) => void;
};

/** Abbruch durch den Nutzer oder eine neue Zeremonie — keine Fehlermeldung zeigen. */
function isUserCancel(error: unknown): boolean {
  const name = error instanceof Error ? error.name : "";
  return name === "NotAllowedError" || name === "AbortError";
}

/**
 * Anmeldung per Passkey (iCloud-Schlüsselbund, Google-Passwortmanager, Windows Hello …).
 * Bietet die Passkeys zusätzlich im Autofill des E-Mail-Felds an, wo der Browser das kann.
 */
export function PasskeyLoginButton({ nextPath = null, onResult }: Props) {
  const t = useT();
  const [supported, setSupported] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const run = React.useCallback(
    async (useBrowserAutofill: boolean) => {
      const started = await startPasskeyLoginAction();
      if (!started.options || !started.challengeId) {
        if (!useBrowserAutofill) onResult({ error: started.error ?? "passkey_failed" });
        return;
      }
      let response;
      try {
        response = await startAuthentication({ optionsJSON: started.options, useBrowserAutofill });
      } catch (error) {
        // Der stille Autofill-Versuch läuft ohne Klick; ein Fehler dort darf keine Meldung zeigen.
        if (!useBrowserAutofill && !isUserCancel(error)) onResult({ error: "passkey_failed" });
        return;
      }
      setPending(true);
      try {
        // Bei Erfolg leitet die Action weiter; zurück kommt nur ein Fehler oder der MFA-Schritt.
        const result = await finishPasskeyLoginAction(started.challengeId, response, nextPath);
        onResult(result);
      } finally {
        setPending(false);
      }
    },
    [nextPath, onResult],
  );

  React.useEffect(() => {
    if (!browserSupportsWebAuthn()) return;
    setSupported(true);
    let cancelled = false;
    void browserSupportsWebAuthnAutofill().then((autofill) => {
      if (autofill && !cancelled) void run(true);
    });
    return () => {
      cancelled = true;
    };
  }, [run]);

  if (!supported) return null;

  return (
    <>
      <div className="flex items-center gap-3 text-xs text-[var(--shell-text-muted)]" aria-hidden>
        <span className="h-px flex-1 bg-[var(--shell-muted-bg)]" />
        {t("auth.login.or")}
        <span className="h-px flex-1 bg-[var(--shell-muted-bg)]" />
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() => void run(false)}
        className={buttonClasses({ variant: "outline", className: "w-full gap-2" })}
      >
        <KeyRound className="size-4" aria-hidden />
        {pending ? "…" : t("auth.login.passkeySubmit")}
      </button>
    </>
  );
}
