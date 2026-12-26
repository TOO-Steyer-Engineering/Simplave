"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser";

import { Button } from "@/components/ui/button";
import { FormFieldsSkeleton } from "@/components/ui/loading-skeletons";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import {
  deleteMyPasskeyAction,
  finishPasskeyRegistrationAction,
  listMyPasskeysAction,
  startPasskeyRegistrationAction,
  type PasskeyListItem,
} from "./passkey-actions";

const ERROR_KEYS: Record<string, string> = {
  unsupported_host: "security.passkeys.errorUnsupportedHost",
  challenge_expired: "security.passkeys.errorExpired",
};

export function PasskeySettings() {
  const t = useT();
  const { dateTime } = useRegionalFormatters();
  const [items, setItems] = useState<PasskeyListItem[] | null>(null);
  const [supported, setSupported] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const result = await listMyPasskeysAction();
    setItems(result.items ?? []);
    if (result.error) setError(t("security.passkeys.errorGeneric"));
  }, [t]);

  useEffect(() => {
    setSupported(browserSupportsWebAuthn());
    void refresh();
  }, [refresh]);

  async function addPasskey() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const started = await startPasskeyRegistrationAction();
      if (!started.options || !started.challengeId) {
        setError(t(ERROR_KEYS[started.error ?? ""] ?? "security.passkeys.errorGeneric"));
        return;
      }
      let response;
      try {
        response = await startRegistration({ optionsJSON: started.options });
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        // Abbruch im Systemdialog ist kein Fehler; InvalidStateError = Passkey existiert schon.
        if (name === "InvalidStateError") setError(t("security.passkeys.errorAlreadyRegistered"));
        else if (name !== "NotAllowedError" && name !== "AbortError") {
          setError(t("security.passkeys.errorGeneric"));
        }
        return;
      }
      const finished = await finishPasskeyRegistrationAction(started.challengeId, response);
      if (finished.error) {
        setError(t(ERROR_KEYS[finished.error] ?? "security.passkeys.errorGeneric"));
        return;
      }
      setInfo(t("security.passkeys.successAdded"));
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function removePasskey(item: PasskeyListItem) {
    if (!window.confirm(t("security.passkeys.removeConfirm", { name: item.name }))) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    const result = await deleteMyPasskeyAction(item.id);
    setBusy(false);
    if (result.error) {
      setError(t("security.passkeys.errorGeneric"));
      return;
    }
    setInfo(t("security.passkeys.successRemoved"));
    await refresh();
  }

  if (items === null) {
    return <FormFieldsSkeleton fields={2} className="max-w-md" />;
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-medium">{t("security.passkeys.title")}</h2>
        <p className="mt-1 text-sm text-[var(--shell-text-secondary)]">{t("security.passkeys.desc")}</p>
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

      {items.length > 0 ? (
        <ul className="divide-y divide-[var(--shell-border-subtle)] rounded-[5px] border border-[var(--shell-border-subtle)]">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-3 py-2 text-sm">
              <KeyRound className="size-4 shrink-0 text-[var(--shell-text-muted)]" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="font-medium">{item.name}</div>
                <div className="text-xs text-[var(--shell-text-muted)]">
                  {t("security.passkeys.createdAt", { date: dateTime(item.createdAt) })}
                  {item.lastUsedAt
                    ? ` · ${t("security.passkeys.lastUsedAt", { date: dateTime(item.lastUsedAt) })}`
                    : null}
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void removePasskey(item)}
                disabled={busy}
              >
                {t("security.passkeys.remove")}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("security.passkeys.empty")}</p>
      )}

      {supported ? (
        <Button type="button" variant="default" size="sm" onClick={() => void addPasskey()} disabled={busy}>
          {t("security.passkeys.add")}
        </Button>
      ) : (
        <p className="text-sm text-[var(--shell-text-muted)]">{t("security.passkeys.unsupportedBrowser")}</p>
      )}
    </div>
  );
}
