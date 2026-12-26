"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formDialogFooterClass } from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import type { MailConnectOptionId } from "@/lib/mail/provider-catalog";
import { getMailConnectOption } from "@/lib/mail/provider-catalog";

type MailOAuthSetupPanelProps = {
  provider: "microsoft" | "google";
  optionId: MailConnectOptionId;
  redirectUri: string;
  existingClientId?: string | null;
  existingTenant?: string | null;
  /** Bereits hinterlegte App: Secret darf leer bleiben (nur Tenant/Client-ID ändern). */
  alreadyConfigured?: boolean;
  highlightTenant?: boolean;
  returnTo?: string;
  onBack: () => void;
  onConnected?: () => void;
};

export function MailOAuthSetupPanel({
  provider,
  optionId,
  redirectUri,
  existingClientId,
  existingTenant,
  alreadyConfigured = false,
  highlightTenant = false,
  returnTo,
  onBack,
  onConnected,
}: MailOAuthSetupPanelProps) {
  const { t } = useI18n();
  const option = getMailConnectOption(optionId);
  const [clientId, setClientId] = useState(existingClientId ?? "");
  const [clientSecret, setClientSecret] = useState("");
  const [tenant, setTenant] = useState(existingTenant?.trim() || "common");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [redirectCopied, setRedirectCopied] = useState(false);

  const copyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setRedirectCopied(true);
      window.setTimeout(() => setRedirectCopied(false), 1500);
    } catch {
      // Clipboard-Zugriff kann blockiert sein; still ignorieren.
    }
  };

  const providerLabel =
    provider === "microsoft"
      ? t("mail.settings.providerM365")
      : t("mail.settings.providerGmail");

  const portal =
    provider === "microsoft"
      ? { name: "Azure Portal", url: "https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade" }
      : { name: "Google Cloud Console", url: "https://console.cloud.google.com/apis/credentials" };

  const canSubmit =
    Boolean(clientId.trim()) && (alreadyConfigured || Boolean(clientSecret.trim()));

  const saveAndConnect = async () => {
    setBusy(true);
    setError(null);
    try {
      const configureRes = await fetch(`/api/mail/oauth/${provider}/configure`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          clientId: clientId.trim(),
          ...(clientSecret.trim() ? { clientSecret: clientSecret.trim() } : {}),
          ...(provider === "microsoft" ? { tenant: tenant.trim() || "common" } : {}),
        }),
      });
      const configureData = (await configureRes.json().catch(() => ({}))) as {
        error?: string;
        mailServiceWarning?: string;
      };
      if (!configureRes.ok) {
        setError(configureData.error ?? `HTTP ${configureRes.status}`);
        return;
      }

      const startRes = await fetch(`/api/mail/oauth/${provider}/start`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ returnTo }),
      });
      if (startRes.status === 403) {
        setError(t("mail.settings.oauthForbidden"));
        return;
      }
      if (startRes.status === 503) {
        setError(t("mail.settings.oauthErrorMailServiceUnavailable"));
        return;
      }
      if (!startRes.ok) {
        const data = (await startRes.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? `HTTP ${startRes.status}`);
        return;
      }
      const data = (await startRes.json()) as { url: string };
      onConnected?.();
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ModalDialogBody variant="form" className={"space-y-3"}>
      <p className="text-sm font-medium">{t(option.labelKey)}</p>

      <p className="text-xs text-muted-foreground">{t("mail.settings.oauthSetupIntro")}</p>
      <a
        href={portal.url}
        target="_blank"
        rel="noopener noreferrer"
        className="ui-link inline-flex items-center gap-1 text-xs"
      >
        {t("mail.settings.oauthSetupPortalLink", { portal: portal.name })}
        <span aria-hidden="true">↗</span>
      </a>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label>{t("mail.settings.oauthRedirectUri")}</Label>
          <div className="flex items-center gap-2">
            <Input
              className="flex-1 font-mono text-xs"
              readOnly
              value={redirectUri}
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 gap-1.5"
              onClick={() => void copyRedirectUri()}
            >
              {redirectCopied ? (
                <Check className="size-3.5" aria-hidden="true" />
              ) : (
                <Copy className="size-3.5" aria-hidden="true" />
              )}
              {redirectCopied ? t("mail.settings.oauthRedirectUriCopied") : t("mail.settings.oauthRedirectUriCopy")}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t("mail.settings.oauthRedirectUriHint")}</p>
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>{t("mail.settings.oauthClientId")}</Label>
          <Input
            className="w-full"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder={t("mail.settings.oauthClientIdPlaceholder")}
          />
        </div>
        <div className="space-y-1 sm:col-span-2">
          <Label>{t("mail.settings.oauthClientSecret")}</Label>
          <Input
            className="w-full"
            type="password"
            value={clientSecret}
            onChange={(e) => setClientSecret(e.target.value)}
            placeholder={
              alreadyConfigured
                ? t("mail.settings.oauthClientSecretKeepPlaceholder")
                : t("mail.settings.oauthClientSecretPlaceholder")
            }
          />
          {alreadyConfigured ? (
            <p className="text-xs text-muted-foreground">{t("mail.settings.oauthClientSecretKeepHint")}</p>
          ) : null}
        </div>
        {provider === "microsoft" ? (
          <div
            className={cn(
              "space-y-1 sm:col-span-2 rounded-md",
              highlightTenant && "border border-[var(--status-warn-border)]/80 bg-[var(--status-warn-bg)]/80 p-3",
            )}
          >
            <Label htmlFor="mail-oauth-microsoft-tenant">{t("mail.settings.oauthMicrosoftTenant")}</Label>
            <Input
              id="mail-oauth-microsoft-tenant"
              className="font-mono text-sm"
              value={tenant}
              onChange={(e) => setTenant(e.target.value)}
              placeholder={t("mail.settings.oauthMicrosoftTenantPlaceholder")}
              autoFocus={highlightTenant}
            />
            <p className="text-xs text-muted-foreground">{t("mail.settings.oauthMicrosoftTenantHint")}</p>
            <p className="text-xs text-muted-foreground">{t("mail.settings.oauthMicrosoftPermissionsHint")}</p>
          </div>
        ) : null}
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </ModalDialogBody>

      <DialogFooter className={cn(formDialogFooterClass, "sm:justify-between")}>
        <Button variant="outline" size="sm" type="button" disabled={busy} onClick={onBack}>
          {t("mail.settings.back")}
        </Button>
        <Button
          size="sm"
          type="button"
          disabled={busy || !canSubmit}
          onClick={() => void saveAndConnect()}
        >
          {busy ? t("mail.settings.connecting") : t("mail.settings.oauthSaveAndConnect", { provider: providerLabel })}
        </Button>
      </DialogFooter>
    </div>
  );
}
