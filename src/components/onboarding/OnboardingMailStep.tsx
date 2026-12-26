"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { MailProviderPicker } from "@/components/mail/MailProviderPicker";
import { MailOAuthSetupPanel } from "@/components/mail/MailOAuthSetupPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getMailConnectOption,
  inferMailConnectOptionIdFromOAuth,
  type MailConnectOptionId,
} from "@/lib/mail/provider-catalog";
import {
  formatMailOAuthReturnError,
  isMailOAuthReconfigureError,
} from "@/lib/mail/oauth-return-ui";
import { ONBOARDING_MAIL_STEP_ID, onboardingPath } from "@/lib/setup/onboarding-steps";
import {
  readMailOAuthAutoStart,
  redirectToLocalhostMailOAuthBridge,
} from "@/lib/mail/oauth-client-start";

export type OnboardingMailManualForm = {
  enabled: boolean;
  connectOptionId: MailConnectOptionId;
  provider: "ews" | "imap_smtp";
  displayName: string;
  emailAddress: string;
  ewsUrl: string;
  authMethod: "basic" | "ntlm";
  imapHost: string;
  imapPort: string;
  smtpHost: string;
  smtpPort: string;
  username: string;
  password: string;
};

type OAuthSetupState = {
  provider: "microsoft" | "google";
  optionId: MailConnectOptionId;
  redirectUri: string;
  clientId?: string | null;
  tenant?: string | null;
  alreadyConfigured: boolean;
  highlightTenant: boolean;
};

type OnboardingMailStepProps = {
  companyName: string;
  value: OnboardingMailManualForm;
  connectedEmail: string | null;
  connectedOptionId?: MailConnectOptionId | null;
  initialOauthError?: string | null;
  onChange: (value: OnboardingMailManualForm) => void;
  onConnectedEmailChange: (email: string | null, optionId?: MailConnectOptionId) => void;
};

export function OnboardingMailStep({
  companyName,
  value,
  connectedEmail,
  connectedOptionId = null,
  initialOauthError = null,
  onChange,
  onConnectedEmailChange,
}: OnboardingMailStepProps) {
  const { t } = useI18n();
  const [mode, setMode] = useState<"picker" | "manual" | "oauth_setup">("picker");
  const [busyId, setBusyId] = useState<MailConnectOptionId | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(
    initialOauthError ? formatMailOAuthReturnError(initialOauthError, t) : null,
  );
  const [oauthErrorCode, setOauthErrorCode] = useState<string | null>(initialOauthError);
  const [oauthSetup, setOauthSetup] = useState<OAuthSetupState | null>(null);
  const reconfigureOpened = useRef(false);

  const set = <K extends keyof OnboardingMailManualForm>(key: K, next: OnboardingMailManualForm[K]) =>
    onChange({ ...value, [key]: next });

  const activeOptionId = connectedOptionId ?? value.connectOptionId;

  const openOAuthSetup = useCallback(
    async (
      optionId: MailConnectOptionId,
      options?: { highlightTenant?: boolean },
    ) => {
      const option = getMailConnectOption(optionId);
      if (!option.oauth) return false;

      setBusyId(optionId);
      setOauthError(null);
      onChange({ ...value, enabled: true, connectOptionId: optionId });
      try {
        const statusRes = await fetch(`/api/mail/oauth/${option.oauth}/status`);
        if (statusRes.status === 403) {
          setOauthError(t("mail.settings.oauthForbidden"));
          setOauthErrorCode("forbidden");
          return false;
        }
        const status = (await statusRes.json()) as {
          configured?: boolean;
          redirectUri?: string;
          clientId?: string | null;
          tenant?: string | null;
        };
        setOauthSetup({
          provider: option.oauth,
          optionId,
          redirectUri: status.redirectUri ?? "",
          clientId: status.clientId,
          tenant: status.tenant,
          alreadyConfigured: Boolean(status.configured),
          highlightTenant: Boolean(options?.highlightTenant && option.oauth === "microsoft"),
        });
        setMode("oauth_setup");
        return true;
      } catch (err) {
        setOauthError(err instanceof Error ? err.message : String(err));
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [onChange, t, value],
  );

  useEffect(() => {
    if (connectedOptionId && !value.enabled) {
      onChange({ ...value, enabled: true, connectOptionId: connectedOptionId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Sync nach OAuth-Rueckkehr
  }, [connectedOptionId]);

  useEffect(() => {
    if (connectedEmail) {
      setOauthError(null);
      setOauthErrorCode(null);
    }
  }, [connectedEmail]);

  useEffect(() => {
    if (!initialOauthError || connectedEmail || reconfigureOpened.current) return;
    if (!isMailOAuthReconfigureError(initialOauthError)) return;
    reconfigureOpened.current = true;
    const optionId: MailConnectOptionId =
      initialOauthError.startsWith("microsoft_") || initialOauthError === "not_configured"
        ? "microsoft365_graph"
        : activeOptionId.startsWith("google")
          ? "google_gmail"
          : "microsoft365_graph";
    void openOAuthSetup(optionId, {
      highlightTenant: initialOauthError === "microsoft_tenant_mismatch",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- einmalig nach OAuth-Fehler
  }, []);

  useEffect(() => {
    if (!initialOauthError || connectedEmail) return;
    void (async () => {
      try {
        const res = await fetch("/api/mail/accounts", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          accounts?: Array<{ provider?: string; email_address?: string | null }>;
        };
        const oauthAccount = (data.accounts ?? []).find(
          (a) => a.provider === "microsoft365_graph" || a.provider === "google_gmail",
        );
        const email = String(oauthAccount?.email_address ?? "").trim();
        if (!email) return;
        const optionId = inferMailConnectOptionIdFromOAuth(
          email,
          oauthAccount?.provider === "google_gmail" ? "google" : "microsoft",
        );
        onConnectedEmailChange(email, optionId);
        onChange({
          ...value,
          enabled: true,
          connectOptionId: optionId,
        });
        setOauthError(null);
        setOauthErrorCode(null);
      } catch {
        // Best effort.
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- einmalig nach OAuth-Fehler
  }, []);

  const startOAuth = useCallback(
    async (optionId: MailConnectOptionId, returnTo = onboardingPath(ONBOARDING_MAIL_STEP_ID), publicOrigin?: string) => {
      const option = getMailConnectOption(optionId);
      if (!option.oauth) return;

      onChange({ ...value, enabled: true, connectOptionId: optionId });

      if (
        redirectToLocalhostMailOAuthBridge({
          provider: option.oauth,
          returnTo,
          bridgePath: "/onboarding",
        })
      ) {
        return;
      }

      setBusyId(optionId);
      setOauthError(null);
      setOauthErrorCode(null);
      try {
        const res = await fetch(`/api/mail/oauth/${option.oauth}/start`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ returnTo, publicOrigin: publicOrigin ?? window.location.origin }),
        });
        if (res.status === 409) {
          setOauthError(t("mail.settings.oauthNotConfigured"));
          setOauthErrorCode("not_configured");
          await openOAuthSetup(optionId);
          return;
        }
        if (res.status === 503) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setOauthError(
            data.error === "mail_service_unavailable"
              ? t("mail.settings.oauthErrorMailServiceUnavailable")
              : t("mail.settings.oauthErrorMailServiceUnavailable"),
          );
          setOauthErrorCode("mail_service_unavailable");
          return;
        }
        if (res.status === 403) {
          setOauthError(t("mail.settings.oauthForbidden"));
          setOauthErrorCode("forbidden");
          return;
        }
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setOauthError(data.error ?? `HTTP ${res.status}`);
          return;
        }
        const data = (await res.json()) as { url: string };
        window.location.href = data.url;
      } catch (err) {
        setOauthError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyId(null);
      }
    },
    [onChange, openOAuthSetup, t, value],
  );

  const oauthAutoStarted = useRef(false);

  useEffect(() => {
    if (oauthAutoStarted.current) return;
    const auto = readMailOAuthAutoStart();
    if (!auto) return;
    oauthAutoStarted.current = true;
    const optionId =
      auto.provider === "microsoft" ? ("microsoft365_graph" as const) : ("google_gmail" as const);
    onChange({ ...value, enabled: true, connectOptionId: optionId });
    void startOAuth(optionId, auto.returnTo, auto.publicOrigin);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- einmaliger OAuth-Bridge-Start
  }, [startOAuth]);

  const openManual = (optionId: MailConnectOptionId) => {
    const option = getMailConnectOption(optionId);
    onChange({
      ...value,
      enabled: true,
      connectOptionId: optionId,
      provider: option.backend === "ews" ? "ews" : "imap_smtp",
      displayName: value.displayName || companyName,
      imapHost: option.imapPreset?.imapHost ?? value.imapHost,
      imapPort: option.imapPreset ? String(option.imapPreset.imapPort) : value.imapPort || "993",
      smtpHost: option.imapPreset?.smtpHost ?? value.smtpHost,
      smtpPort: option.imapPreset ? String(option.imapPreset.smtpPort) : value.smtpPort || "465",
    });
    setOauthError(null);
    setMode("manual");
  };

  const handleSelect = async (optionId: MailConnectOptionId) => {
    const option = getMailConnectOption(optionId);
    if (option.oauth) {
      // Nach Tenant-/Secret-Fehlern Setup öffnen statt erneut blind zu starten.
      if (isMailOAuthReconfigureError(oauthErrorCode)) {
        await openOAuthSetup(optionId, {
          highlightTenant: oauthErrorCode === "microsoft_tenant_mismatch",
        });
        return;
      }
      setBusyId(optionId);
      setOauthError(null);
      setOauthErrorCode(null);
      onChange({ ...value, enabled: true, connectOptionId: optionId });
      try {
        const statusRes = await fetch(`/api/mail/oauth/${option.oauth}/status`);
        if (statusRes.status === 403) {
          setOauthError(t("mail.settings.oauthForbidden"));
          setOauthErrorCode("forbidden");
          return;
        }
        const status = (await statusRes.json()) as {
          configured?: boolean;
          redirectUri?: string;
          clientId?: string | null;
          tenant?: string | null;
        };
        if (status.configured) {
          await startOAuth(optionId);
          return;
        }
        setOauthSetup({
          provider: option.oauth,
          optionId,
          redirectUri: status.redirectUri ?? "",
          clientId: status.clientId,
          tenant: status.tenant,
          alreadyConfigured: false,
          highlightTenant: false,
        });
        setMode("oauth_setup");
      } catch (err) {
        setOauthError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyId(null);
      }
      return;
    }
    openManual(optionId);
  };

  const isEws = value.provider === "ews";
  const isImap = value.provider === "imap_smtp";

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">{t("firstRun.mailHint")}</p>

      {mode === "picker" ? (
        <div className="space-y-3">
          {connectedEmail ? (
            <div className="space-y-2">
              <div className="rounded-lg border border-[var(--status-ok-border)]/40 bg-[var(--status-ok-bg)] px-3 py-2 text-sm text-[var(--status-ok-fg)]">
                {t("mail.settings.oauthConnected", { email: connectedEmail })}
              </div>
              <p className="text-sm text-muted-foreground">{t("mail.settings.addAnotherAccountHint")}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t("mail.settings.chooseProvider")}</p>
          )}
          <MailProviderPicker
            onSelect={handleSelect}
            busyId={busyId}
            selectedId={activeOptionId}
          />
          {oauthError ? <p className="text-sm text-destructive">{oauthError}</p> : null}
          {oauthError && isMailOAuthReconfigureError(oauthErrorCode) ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyId !== null}
              onClick={() =>
                void openOAuthSetup(
                  oauthErrorCode?.startsWith("microsoft_") || oauthErrorCode === "not_configured"
                    ? "microsoft365_graph"
                    : activeOptionId,
                  { highlightTenant: oauthErrorCode === "microsoft_tenant_mismatch" },
                )
              }
            >
              {t("mail.settings.oauthReconfigure")}
            </Button>
          ) : null}
          <p className="text-xs text-muted-foreground">{t("firstRun.mailProviderHint")}</p>
        </div>
      ) : null}

      {mode === "oauth_setup" && oauthSetup ? (
        <MailOAuthSetupPanel
          provider={oauthSetup.provider}
          optionId={oauthSetup.optionId}
          redirectUri={oauthSetup.redirectUri}
          existingClientId={oauthSetup.clientId}
          existingTenant={oauthSetup.tenant}
          alreadyConfigured={oauthSetup.alreadyConfigured}
          highlightTenant={oauthSetup.highlightTenant}
          returnTo={onboardingPath(ONBOARDING_MAIL_STEP_ID)}
          onBack={() => {
            setMode("picker");
            setOauthSetup(null);
          }}
        />
      ) : null}

      {mode === "manual" ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">{t(getMailConnectOption(value.connectOptionId).labelKey)}</p>
            <Button variant="outline" size="sm" type="button" onClick={() => setMode("picker")}>
              {t("mail.settings.back")}
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <Label>{t("mail.settings.displayName")}</Label>
              <Input
                className="w-full"
                value={value.displayName}
                onChange={(e) => set("displayName", e.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>{t("mail.settings.emailAddress")}</Label>
              <Input
                className="w-full"
                type="email"
                value={value.emailAddress}
                onChange={(e) => set("emailAddress", e.target.value)}
              />
            </div>

            {isEws ? (
              <>
                <div className="space-y-1 sm:col-span-2">
                  <Label>{t("mail.settings.ewsUrl")}</Label>
                  <Input
                    className="w-full"
                    value={value.ewsUrl}
                    placeholder={t("mail.settings.ewsUrlPlaceholder")}
                    onChange={(e) => set("ewsUrl", e.target.value)}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>{t("mail.settings.authMethod")}</Label>
                  <Select
                    value={value.authMethod}
                    onValueChange={(v) => set("authMethod", (v ?? "ntlm") as "basic" | "ntlm")}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ntlm">{t("mail.settings.authNtlm")}</SelectItem>
                      <SelectItem value="basic">{t("mail.settings.authBasic")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            ) : null}

            {isImap ? (
              <>
                <div className="space-y-1">
                  <Label>{t("mail.settings.imapHost")}</Label>
                  <Input
                    className="w-full"
                    value={value.imapHost}
                    onChange={(e) => set("imapHost", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("mail.settings.imapPort")}</Label>
                  <Input
                    className="w-full"
                    value={value.imapPort}
                    onChange={(e) => set("imapPort", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("mail.settings.smtpHost")}</Label>
                  <Input
                    className="w-full"
                    value={value.smtpHost}
                    onChange={(e) => set("smtpHost", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t("mail.settings.smtpPort")}</Label>
                  <Input
                    className="w-full"
                    value={value.smtpPort}
                    onChange={(e) => set("smtpPort", e.target.value)}
                  />
                </div>
              </>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t("mail.settings.username")}</Label>
                <Input
                  className="w-full"
                  value={value.username}
                  onChange={(e) => set("username", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("mail.settings.password")}</Label>
                <Input
                  className="w-full"
                  type="password"
                  value={value.password}
                  onChange={(e) => set("password", e.target.value)}
                />
              </div>
            </div>
          </div>

          {value.connectOptionId === "imap_gmail" ? (
            <p className="text-xs text-muted-foreground">{t("mail.settings.gmailAppPasswordHint")}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
