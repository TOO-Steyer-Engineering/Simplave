"use client";

import { Button } from "@/components/ui/button";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/i18n/useT";
import {
  resolveMfaClientErrorKey,
  unverifiedTotpFactorIds,
} from "@/lib/auth/mfa-enroll-factors";
import { logSelfMfaEnrolled, logSelfMfaRemoved } from "@/lib/auth/mfa-security-audit.server";
import { createClient as createSupabaseClient } from "@/lib/database/browser";
import { FormFieldsSkeleton } from "@/components/ui/loading-skeletons";

type EnrollState = {
  factorId: string;
  qrCode: string;
  secret: string;
};

export function SecurityClient() {
  const t = useT();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [enrolled, setEnrolled] = useState(false);
  const [enroll, setEnroll] = useState<EnrollState | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const supabase = createSupabaseClient();
    const { data, error: listErr } = await supabase.auth.mfa.listFactors();
    if (!listErr && data) {
      const verified = (data.totp ?? []).some((f) => f.status === "verified");
      setEnrolled(verified);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function startEnroll() {
    setBusy(true);
    setError(null);
    setInfo(null);
    const supabase = createSupabaseClient();

    // Vorher haengengebliebene, unverifizierte Faktoren entfernen, damit der
    // erneute Enroll nicht an einem Namens-/Faktorkonflikt scheitert.
    // listFactors().totp enthält nur verifizierte Faktoren — pending liegt in all.
    const { data: existing } = await supabase.auth.mfa.listFactors();
    for (const factorId of unverifiedTotpFactorIds(existing)) {
      await supabase.auth.mfa.unenroll({ factorId });
    }

    const { data, error: enrollErr } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `Simplave ${Date.now()}`,
    });
    setBusy(false);
    if (enrollErr || !data) {
      setError(t(resolveMfaClientErrorKey(enrollErr, "enroll")));
      return;
    }
    setCode("");
    setEnroll({
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    });
  }

  async function verifyEnroll() {
    if (!enroll) return;
    setBusy(true);
    setError(null);
    const supabase = createSupabaseClient();
    const { error: verifyErr } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enroll.factorId,
      code: code.trim(),
    });
    setBusy(false);
    if (verifyErr) {
      setError(t(resolveMfaClientErrorKey(verifyErr, "verify")));
      return;
    }
    setEnroll(null);
    setCode("");
    setInfo(t("security.twoFactor.successEnrolled"));
    await logSelfMfaEnrolled();
    await refresh();
    router.refresh();
  }

  function cancelEnroll() {
    setEnroll(null);
    setCode("");
    setError(null);
  }

  async function removeFactor() {
    if (!window.confirm(t("security.twoFactor.removeConfirm"))) return;
    setBusy(true);
    setError(null);
    const supabase = createSupabaseClient();
    const { data } = await supabase.auth.mfa.listFactors();
    for (const f of data?.totp ?? []) {
      await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    setBusy(false);
    setEnrolled(false);
    setInfo(t("security.twoFactor.successRemoved"));
    await logSelfMfaRemoved();
    await refresh();
    router.refresh();
  }

  if (loading) {
    return <FormFieldsSkeleton fields={3} className="max-w-md" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-medium">{t("security.twoFactor.title")}</h2>
        <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">{t("security.twoFactor.desc")}</p>
      </div>

      {info ? (
        <div className="rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-3 py-2 text-sm text-[var(--status-ok-fg)]">
          {info}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
          {error}
        </div>
      ) : null}

      <div className="flex items-center gap-2 text-sm">
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full ${enrolled ? "bg-[var(--status-ok)]" : "bg-[var(--status-warn)]"}`}
        />
        <span className="font-medium">
          {enrolled ? t("security.twoFactor.statusActive") : t("security.twoFactor.statusInactive")}
        </span>
      </div>

      {!enrolled && !enroll ? (
        <Button type="button" variant="default" size="sm" onClick={startEnroll} disabled={busy}>
          {t("security.twoFactor.enrollButton")}
        </Button>
      ) : null}

      {enroll ? (
        <section className="space-y-4 rounded-[5px] border border-[var(--shell-border-subtle)] p-4">
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("security.twoFactor.scanHint")}</p>
          <p className="text-sm text-[var(--shell-text-secondary)]">{t("security.twoFactor.enrollHint")}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={enroll.qrCode}
            alt="TOTP QR"
            className="h-48 w-48 rounded bg-white p-2"
          />
          <div>
            <label className="block text-xs text-[var(--shell-text-muted)]">{t("security.twoFactor.secretLabel")}</label>
            <code className="mt-1 block break-all rounded bg-[var(--color-neutral-100)] px-2 py-1 text-sm">
              {enroll.secret}
            </code>
          </div>
          <div className="max-w-xs">
            <label className="block text-sm mb-1" htmlFor="mfa-code">
              {t("security.twoFactor.codeLabel")}
            </label>
            <input
              id="mfa-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="w-full rounded-[5px] border px-3 py-2 font-mono text-lg tracking-widest dark:bg-gray-800"
              placeholder="000000"
            />
          </div>
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={verifyEnroll}
              disabled={busy || code.length !== 6}
            >
              {t("security.twoFactor.verifyButton")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={cancelEnroll} disabled={busy}>
              {t("security.twoFactor.cancel")}
            </Button>
          </div>
        </section>
      ) : null}

      {enrolled && !enroll ? (
        <Button type="button" variant="destructive" size="sm" onClick={removeFactor} disabled={busy}>
          {t("security.twoFactor.removeButton")}
        </Button>
      ) : null}
    </div>
  );
}
