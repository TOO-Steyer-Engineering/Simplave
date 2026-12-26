"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";

import { loginAction, type LoginActionState } from "./actions";
import { SimplaveLoginLockup } from "@/components/brand/SimplaveLoginLockup";
import { AuthFlowShell } from "@/components/auth/AuthFlowShell";
import { LoginCredentialsForm } from "@/components/auth/LoginCredentialsForm";
import { MfaStepForm } from "@/components/auth/MfaStepForm";
import { useT } from "@/i18n/useT";

const LoginLogo = React.memo(function LoginLogo({ svg }: { svg: string }) {
  return <SimplaveLoginLockup svg={svg} />;
});

export default function LoginClient({
  lockupSvg,
  startOnMfa = false,
  mfaEmail = null,
}: {
  lockupSvg: string;
  startOnMfa?: boolean;
  mfaEmail?: string | null;
}) {
  const t = useT();
  const sp = useSearchParams();
  const queryError = sp.get("error");
  const nextPath = sp.get("next");
  const reason = sp.get("reason");
  const sessionReason = sp.get("session_reason");

  const sessionExpiredMessage = React.useMemo(() => {
    if (reason !== "session_expired") return null;
    return sessionReason === "timebox"
      ? "errorSessionExpiredTimebox"
      : "errorSessionExpiredInactivity";
  }, [reason, sessionReason]);

  const [passkeyState, setPasskeyState] = React.useState<LoginActionState>(null);
  const [formState, formAction] = useActionState<LoginActionState, FormData>(loginAction, null);
  const state = passkeyState ?? formState;
  const showMfa = startOnMfa || sp.get("step") === "mfa" || Boolean(state?.requiresMfa);
  const error = state?.error ?? queryError;

  return (
    <AuthFlowShell logo={<LoginLogo svg={lockupSvg} />}>
      {showMfa ? (
        <>
          {/* Passwort ist schon geprüft: statt leerer Felder zeigen, wer gerade angemeldet wird. */}
          {(state?.email ?? mfaEmail) ? (
            <div data-login-mfa-account className="rounded-[5px] bg-[var(--shell-muted-bg)] px-3 py-2 text-center text-sm">
              <span className="text-[var(--shell-text-secondary)]">{t("security.login.signedInAs")} </span>
              <span className="font-medium break-all">{state?.email ?? mfaEmail}</span>
            </div>
          ) : null}
          <div className="mt-6">
            <MfaStepForm autoFocus compact />
          </div>
        </>
      ) : (
        <LoginCredentialsForm
          formAction={formAction}
          error={error}
          sessionExpiredKey={sessionExpiredMessage}
          nextPath={nextPath}
          onPasskeyResult={setPasskeyState}
        />
      )}
    </AuthFlowShell>
  );
}
