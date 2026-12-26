"use client";

import { useCallback, useEffect, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { MailAccount } from "@/lib/mail/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  formDialogBodyClass,
  formDialogContentClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  readMailOAuthAutoStart,
  redirectToLocalhostMailOAuthBridge,
} from "@/lib/mail/oauth-client-start";
import { MailProviderPicker } from "@/components/mail/MailProviderPicker";
import { MailOAuthSetupPanel } from "@/components/mail/MailOAuthSetupPanel";
import {
  MailAccountAccessFields,
  type MailAccessCandidate,
  type MailAccessMember,
} from "@/components/mail/MailAccountAccessFields";
import { mailAccountAccessSummaryKind, mailAccountEditDialogMode } from "@/lib/mail/account-access";
import { MailCleanupPanel } from "@/components/mail/MailCleanupPanel";
import {
  getMailConnectOption,
  type MailConnectOptionId,
} from "@/lib/mail/provider-catalog";
import type { MailConnectOptionsSnapshot } from "@/lib/mail/connect-options.server";

/**
 * Mailkonten-Verwaltung: Liste + Anlage-/Bearbeitungs-Dialog.
 * EWS (erster Provider) und IMAP/SMTP sind vollstaendig; OAuth-Provider
 * (M365/Gmail) folgen — Auswahl zeigt einen Hinweis.
 */

type AccountForm = {
  id?: string;
  kind: "personal" | "team" | "shared";
  provider: "ews" | "imap_smtp" | "microsoft365_graph" | "google_gmail";
  displayName: string;
  emailAddress: string;
  targetMailboxAddress: string;
  ewsUrl: string;
  authMethod: "basic" | "ntlm";
  username: string;
  password: string;
  imapHost: string;
  imapPort: string;
  smtpHost: string;
  smtpPort: string;
  allowSelfSigned: boolean;
  syncMode: "push" | "polling" | "manual";
  calendarSyncEnabled: boolean;
  contactsSyncEnabled: boolean;
};

const EMPTY_FORM: AccountForm = {
  kind: "personal",
  provider: "ews",
  displayName: "",
  emailAddress: "",
  targetMailboxAddress: "",
  ewsUrl: "",
  authMethod: "ntlm",
  username: "",
  password: "",
  imapHost: "",
  imapPort: "993",
  smtpHost: "",
  smtpPort: "465",
  allowSelfSigned: false,
  syncMode: "push",
  calendarSyncEnabled: false,
  contactsSyncEnabled: false,
};

export function MailSettingsClient({
  initialAccounts,
  connectOptions: initialConnectOptions,
  returnTo = "/dashboard/mail/settings",
  embedded: _embedded = false,
  currentUserId = null,
}: {
  initialAccounts: MailAccount[];
  connectOptions: MailConnectOptionsSnapshot;
  /** OAuth-Return nach Connect (Settings vs. Mail-Modul) */
  returnTo?: string;
  /** In Settings-Shell: kein eigener Page-Titel / Außen-Padding */
  embedded?: boolean;
  currentUserId?: string | null;
}) {
  const { t, locale } = useI18n();
  const [accounts, setAccounts] = useState<MailAccount[]>(initialAccounts);
  const [connectOptions, setConnectOptions] = useState(initialConnectOptions);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<AccountForm>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  // Kachel-Assistent: erst Provider waehlen, dann Formular bzw. OAuth-Verbinden.
  const [mode, setMode] = useState<"picker" | "form" | "oauth" | "oauth_setup">("picker");
  const [oauthProvider, setOauthProvider] = useState<"microsoft" | "google">("microsoft");
  const [oauthSetup, setOauthSetup] = useState<{
    provider: "microsoft" | "google";
    optionId: MailConnectOptionId;
    redirectUri: string;
    clientId?: string | null;
    tenant?: string | null;
    alreadyConfigured?: boolean;
    highlightTenant?: boolean;
  } | null>(null);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [oauthBusyId, setOauthBusyId] = useState<MailConnectOptionId | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [accessShareWithAll, setAccessShareWithAll] = useState(false);
  const [accessShareRole, setAccessShareRole] = useState<"reader" | "member">("reader");
  const [accessMembers, setAccessMembers] = useState<MailAccessMember[]>([]);
  const [accessCandidates, setAccessCandidates] = useState<MailAccessCandidate[]>([]);
  const [accessConnectedBy, setAccessConnectedBy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/mail/accounts?scope=manage", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { accounts: MailAccount[] };
      setAccounts(data.accounts);
    }
  }, []);

  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  // OAuth-Rueckleitung auswerten (?mailConnected / ?mailError).
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const connected = sp.get("mailConnected");
    const mailError = sp.get("mailError");
    if (connected) {
      setBanner({ kind: "success", text: t("mail.settings.oauthConnected", { email: connected }) });
      void refresh();
    } else if (mailError) {
      const detail = sp.get("mailErrorDetail");
      const text =
        mailError === "not_configured"
          ? t("mail.settings.oauthNotConfigured")
          : mailError === "forbidden"
            ? t("mail.settings.oauthForbidden")
            : mailError === "access_denied"
              ? t("mail.settings.oauthErrorAccessDenied")
              : mailError === "microsoft_tenant_mismatch"
                ? t("mail.settings.oauthErrorTenantMismatch")
                : mailError === "microsoft_invalid_secret"
                  ? t("mail.settings.oauthErrorInvalidSecret")
                  : mailError === "microsoft_redirect_mismatch"
                    ? t("mail.settings.oauthErrorRedirectMismatch")
                    : mailError === "mail_service_unavailable"
                      ? t("mail.settings.oauthErrorMailServiceUnavailable")
                    : detail
                      ? t("mail.settings.oauthErrorFailedDetail", { detail })
                      : mailError;
      setBanner({ kind: "error", text });

      if (
        mailError === "microsoft_tenant_mismatch" ||
        mailError === "microsoft_invalid_secret" ||
        mailError === "microsoft_redirect_mismatch"
      ) {
        void (async () => {
          try {
            const statusRes = await fetch("/api/mail/oauth/microsoft/status");
            if (!statusRes.ok) return;
            const status = (await statusRes.json()) as {
              configured?: boolean;
              redirectUri?: string;
              clientId?: string | null;
              tenant?: string | null;
            };
            setOauthSetup({
              provider: "microsoft",
              optionId: "microsoft365_graph",
              redirectUri: status.redirectUri ?? "",
              clientId: status.clientId,
              tenant: status.tenant,
              alreadyConfigured: Boolean(status.configured),
              highlightTenant: mailError === "microsoft_tenant_mismatch",
            });
            setOauthProvider("microsoft");
            setMode("oauth_setup");
            setDialogOpen(true);
          } catch {
            // Best effort — Banner bleibt sichtbar.
          }
        })();
      }
    }
    if (connected || mailError) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim Mount
  }, []);

  const set = <K extends keyof AccountForm>(key: K, value: AccountForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const refreshConnectOptions = useCallback(async () => {
    const res = await fetch("/api/mail/connect-options", { cache: "no-store" });
    if (res.ok) {
      setConnectOptions((await res.json()) as MailConnectOptionsSnapshot);
    }
  }, []);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setError(null);
    setOauthError(null);
    setOauthSetup(null);
    setAccessShareWithAll(false);
    setAccessShareRole("reader");
    setAccessMembers([]);
    setAccessCandidates([]);
    setAccessConnectedBy(null);
    setMode("picker");
    void refreshConnectOptions();
    setDialogOpen(true);
  };

  const loadAccess = async (accountId: string) => {
    const res = await fetch(`/api/mail/accounts/${accountId}/access`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      shareWithAllUsers: boolean;
      shareWithAllRole: "reader" | "member";
      connectedByName: string | null;
      members: MailAccessMember[];
      candidates: MailAccessCandidate[];
    };
    setAccessShareWithAll(data.shareWithAllUsers);
    setAccessShareRole(data.shareWithAllRole);
    setAccessMembers(data.members);
    setAccessCandidates(data.candidates);
    setAccessConnectedBy(data.connectedByName);
  };

  const openEdit = (account: MailAccount) => {
    setForm({
      ...EMPTY_FORM,
      id: account.id,
      kind: account.kind,
      provider: account.provider,
      displayName: account.display_name,
      emailAddress: account.email_address,
      syncMode: account.sync_mode,
    });
    setError(null);
    setMode(mailAccountEditDialogMode(account.provider));
    setOauthProvider(account.provider === "google_gmail" ? "google" : "microsoft");
    setDialogOpen(true);
    void loadAccess(account.id);
  };

  const pickProvider = async (optionId: MailConnectOptionId) => {
    if (!connectOptions.optionIds.includes(optionId)) return;
    setError(null);
    setOauthError(null);
    const option = getMailConnectOption(optionId);
    if (option.oauth) {
      setOauthProvider(option.oauth);
      setOauthBusyId(optionId);
      try {
        const statusRes = await fetch(`/api/mail/oauth/${option.oauth}/status`);
        if (statusRes.status === 403) {
          setOauthError(t("mail.settings.oauthForbidden"));
          return;
        }
        const status = (await statusRes.json()) as {
          configured?: boolean;
          redirectUri?: string;
          clientId?: string | null;
          tenant?: string | null;
        };
        if (status.configured) {
          await startOAuth(option.oauth, optionId);
          return;
        }
        if (!connectOptions.canManageManual) {
          setOauthError(t("mail.settings.oauthNotConfigured"));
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
        setOauthBusyId(null);
      }
      return;
    }
    setForm({
      ...EMPTY_FORM,
      provider: option.backend === "ews" ? "ews" : "imap_smtp",
      imapHost: option.imapPreset?.imapHost ?? "",
      imapPort: option.imapPreset ? String(option.imapPreset.imapPort) : "993",
      smtpHost: option.imapPreset?.smtpHost ?? "",
      smtpPort: option.imapPreset ? String(option.imapPreset.smtpPort) : "465",
    });
    setMode("form");
  };

  const startOAuth = useCallback(
    async (
      provider: "microsoft" | "google",
      optionId?: MailConnectOptionId,
      oauthReturnTo: string = returnTo,
      publicOrigin?: string,
    ) => {
      if (
        redirectToLocalhostMailOAuthBridge({
          provider,
          returnTo: oauthReturnTo,
          bridgePath: oauthReturnTo,
        })
      ) {
        return;
      }

      setOauthBusy(true);
      setOauthBusyId(optionId ?? null);
      setOauthError(null);
      try {
        const res = await fetch(`/api/mail/oauth/${provider}/start`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            returnTo: oauthReturnTo,
            publicOrigin: publicOrigin ?? window.location.origin,
          }),
        });
        if (res.status === 409) {
          setOauthError(t("mail.settings.oauthNotConfigured"));
          return;
        }
        if (res.status === 403) {
          setOauthError(t("mail.settings.oauthForbidden"));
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
        setOauthBusy(false);
        setOauthBusyId(null);
      }
    },
    [returnTo, t],
  );

  useEffect(() => {
    const auto = readMailOAuthAutoStart();
    if (!auto) return;
    void startOAuth(auto.provider, undefined, auto.returnTo, auto.publicOrigin);
  }, [startOAuth]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const payload = {
        kind: form.kind,
        provider: form.provider,
        displayName: form.displayName,
        emailAddress: form.emailAddress,
        targetMailboxAddress: form.targetMailboxAddress || null,
        ewsUrl: form.ewsUrl || null,
        ...(form.provider === "microsoft365_graph" || form.provider === "google_gmail"
          ? {}
          : { authMethod: form.authMethod }),
        ...(form.username || form.password
          ? { username: form.username, password: form.password }
          : {}),
        imapHost: form.imapHost || null,
        imapPort: form.imapPort ? Number(form.imapPort) : null,
        smtpHost: form.smtpHost || null,
        smtpPort: form.smtpPort ? Number(form.smtpPort) : null,
        allowSelfSigned: form.allowSelfSigned,
        syncMode: form.syncMode,
        calendarSyncEnabled: form.calendarSyncEnabled,
        contactsSyncEnabled: form.contactsSyncEnabled,
      };
      const res = await fetch(form.id ? `/api/mail/accounts/${form.id}` : "/api/mail/accounts", {
        method: form.id ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? `HTTP ${res.status}`);
      }
      if (form.id) {
        const accessRes = await fetch(`/api/mail/accounts/${form.id}/access`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            shareWithAllUsers: accessShareWithAll,
            shareWithAllRole: accessShareRole,
            members: accessMembers.map((m) => ({ userId: m.userId, role: m.role })),
          }),
        });
        if (!accessRes.ok) {
          const data = (await accessRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? `HTTP ${accessRes.status}`);
        }
      }
      setDialogOpen(false);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const testConnection = async (accountId: string) => {
    setFeedback((prev) => ({ ...prev, [accountId]: "…" }));
    const res = await fetch(`/api/mail/accounts/${accountId}/test-connection`, { method: "POST" });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setFeedback((prev) => ({
      ...prev,
      [accountId]: data.ok ? t("mail.settings.testOk") : (data.error ?? "Error"),
    }));
    await refresh();
  };

  const syncNow = async (accountId: string) => {
    const res = await fetch(`/api/mail/accounts/${accountId}/sync-now`, { method: "POST" });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    setFeedback((prev) => ({
      ...prev,
      [accountId]: data.ok ? t("mail.settings.syncQueued") : (data.error ?? "Error"),
    }));
  };

  const deleteAccount = async (accountId: string) => {
    if (!window.confirm(t("mail.settings.deleteConfirm"))) return;
    await fetch(`/api/mail/accounts/${accountId}`, { method: "DELETE" });
    await refresh();
  };

  const statusBadge = (account: MailAccount) => {
    const label = t(`mail.settings.status${account.status.charAt(0).toUpperCase()}${account.status.slice(1)}`);
    return (
      <Badge variant={account.status === "error" ? "destructive" : account.status === "active" ? "default" : "secondary"}>
        {label}
      </Badge>
    );
  };

  const isEws = form.provider === "ews";
  const isImap = form.provider === "imap_smtp";
  const isOauth = form.provider === "microsoft365_graph" || form.provider === "google_gmail";

  // Base-UI `Select` benötigt `items` (value→label), damit `SelectValue`
  // ein lesbares Label statt des Rohwerts (z. B. "imap_smtp") anzeigt.
  const providerItems = [
    { value: "ews", label: t("mail.settings.providerEws") },
    { value: "imap_smtp", label: t("mail.settings.providerImap") },
  ];
  const kindItems = [
    { value: "personal", label: t("mail.settings.kindPersonal") },
    { value: "team", label: t("mail.settings.kindTeam") },
    { value: "shared", label: t("mail.settings.kindShared") },
  ];
  const authMethodItems = [
    { value: "ntlm", label: t("mail.settings.authNtlm") },
    { value: "basic", label: t("mail.settings.authBasic") },
  ];
  const syncModeItems = [
    { value: "push", label: t("mail.settings.syncPush") },
    { value: "polling", label: t("mail.settings.syncPolling") },
    { value: "manual", label: t("mail.settings.syncManual") },
  ];

  const visibleConnectOptionIds = connectOptions.optionIds;
  const singleOAuthOption =
    visibleConnectOptionIds.length === 1 ? getMailConnectOption(visibleConnectOptionIds[0]) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 text-sm text-muted-foreground">{t("mail.settings.title")}</p>
        <Button size="sm" variant="outline" className="shrink-0" onClick={openCreate}>
          {t("mail.settings.addAccount")}
        </Button>
      </div>

      {banner ? (
        <div
          className={cn(
            "rounded-lg border px-3 py-2 text-sm",
            banner.kind === "success"
              ? "ui-status ui-status--ok"
              : "border-destructive/40 bg-destructive/10 text-destructive",
          )}
        >
          {banner.text}
        </div>
      ) : null}

      <MailCleanupPanel accounts={accounts} />

      {accounts.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("mail.noAccounts")}</p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {accounts.map((account) => (
            <li key={account.id} className="space-y-1.5 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{account.display_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {account.email_address} · {account.provider}
                    {account.last_sync_at
                      ? ` · ${t("mail.settings.lastSync")}: ${new Date(account.last_sync_at).toLocaleString(locale)}`
                      : ""}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {(() => {
                      const kind = mailAccountAccessSummaryKind({
                        shareWithAllUsers: Boolean(account.share_with_all_users),
                        shareWithAllRole: account.share_with_all_role === "member" ? "member" : "reader",
                        memberCountExcludingOwner: account.member_count_excluding_owner ?? 0,
                        createdBy: account.created_by ?? null,
                        currentUserId,
                      });
                      if (kind === "allRead") return t("mail.settings.accessSummaryAllRead");
                      if (kind === "allSend") return t("mail.settings.accessSummaryAllSend");
                      if (kind === "people") {
                        return t("mail.settings.accessSummaryPeople", {
                          count: account.member_count_excluding_owner ?? 0,
                        });
                      }
                      if (kind === "nobody") return t("mail.settings.accessSummaryNobody");
                      if (kind === "onlyConnector") return t("mail.settings.accessSummaryOnlyConnector");
                      return t("mail.settings.accessSummaryOnlyYou");
                    })()}
                  </p>
                </div>
                {statusBadge(account)}
              </div>
              {account.last_error ? (
                <p className="truncate text-xs text-destructive">{account.last_error}</p>
              ) : null}
              <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="outline" size="sm" onClick={() => void testConnection(account.id)}>
                  {t("mail.settings.testConnection")}
                </Button>
                <Button variant="outline" size="sm" onClick={() => void syncNow(account.id)}>
                  {t("mail.settings.syncNow")}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => openEdit(account)}>
                  {t("mail.settings.editAccount")}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void deleteAccount(account.id)}>
                  {t("mail.settings.deleteAccount")}
                </Button>
                {feedback[account.id] ? (
                  <span className="text-xs text-muted-foreground">{feedback[account.id]}</span>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className={formDialogContentClass}>
          <DialogHeader className="shrink-0">
            <DialogTitle>
              {mode === "picker"
                ? connectOptions.oauthOnly && singleOAuthOption
                  ? t(singleOAuthOption.labelKey)
                  : t("mail.settings.chooseProvider")
                : mode === "oauth_setup"
                  ? t("mail.settings.oauthSetupTitle")
                  : form.id
                    ? t("mail.settings.editAccount")
                    : t("mail.settings.addAccount")}
            </DialogTitle>
          </DialogHeader>

          {/* Schritt 1: Provider-Kacheln (nur vom Admin freigegebene OAuth-Anbieter) */}
          {mode === "picker" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <ModalDialogBody variant="form" className={"flex flex-col gap-4"}>
                {visibleConnectOptionIds.length > 0 ? (
                  <>
                    {connectOptions.oauthOnly ? (
                      <p className="text-center text-sm text-muted-foreground">
                        {t("mail.settings.oauthConnectHint")}
                      </p>
                    ) : null}
                    <MailProviderPicker
                      onSelect={(id) => void pickProvider(id)}
                      busyId={oauthBusyId}
                      optionIds={visibleConnectOptionIds}
                      size="lg"
                      className="min-h-0 flex-1"
                    />
                    {oauthError ? (
                      <p className="text-center text-sm text-destructive">{oauthError}</p>
                    ) : null}
                  </>
                ) : (
                  <p className="py-4 text-center text-sm text-muted-foreground">
                    {t("mail.settings.oauthNotConfigured")}
                  </p>
                )}
              </ModalDialogBody>
              <DialogFooter className={formDialogFooterClass}>
                <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                  {t("mail.settings.cancel")}
                </Button>
              </DialogFooter>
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
              returnTo={returnTo}
              onBack={() => {
                setMode("picker");
                setOauthSetup(null);
              }}
            />
          ) : null}

          {/* Schritt 2a: OAuth-Verbinden (bestehendes Konto) */}
          {mode === "oauth" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <ModalDialogBody variant="form" className={"flex flex-col justify-center gap-4"}>
                <p className="text-sm text-muted-foreground">
                  {t("mail.settings.oauthConnectIntro", {
                    provider:
                      oauthProvider === "microsoft"
                        ? t("mail.settings.providerM365")
                        : t("mail.settings.providerGmail"),
                  })}
                </p>
                {oauthError ? <p className="text-sm text-destructive">{oauthError}</p> : null}
              </ModalDialogBody>
              <DialogFooter className={cn(formDialogFooterClass, "sm:justify-between")}>
                <Button variant="ghost" size="sm" onClick={() => setMode("picker")}>
                  {t("mail.settings.back")}
                </Button>
                <Button size="sm" disabled={oauthBusy} onClick={() => void startOAuth(oauthProvider)}>
                  {oauthBusy
                    ? t("mail.settings.connecting")
                    : t("mail.settings.connectNow", {
                        provider:
                          oauthProvider === "microsoft"
                            ? t("mail.settings.providerM365")
                            : t("mail.settings.providerGmail"),
                      })}
                </Button>
              </DialogFooter>
            </div>
          ) : null}

          {/* Schritt 2b: Manuelles Formular (IMAP/Exchange) */}
          {mode === "form" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <ModalDialogBody variant="form" className={"space-y-5"}>
            {/* Kontodaten */}
            <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("mail.settings.provider")}</Label>
                <Select value={form.provider} onValueChange={(v) => set("provider", (v ?? "ews") as AccountForm["provider"])} items={providerItems}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ews">{t("mail.settings.providerEws")}</SelectItem>
                    <SelectItem value="imap_smtp">{t("mail.settings.providerImap")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("mail.settings.kind")}</Label>
                <Select value={form.kind} onValueChange={(v) => set("kind", (v ?? "personal") as AccountForm["kind"])} items={kindItems}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="personal">{t("mail.settings.kindPersonal")}</SelectItem>
                    <SelectItem value="team">{t("mail.settings.kindTeam")}</SelectItem>
                    <SelectItem value="shared">{t("mail.settings.kindShared")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("mail.settings.displayName")}</Label>
                <Input className="w-full" value={form.displayName} onChange={(e) => set("displayName", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t("mail.settings.emailAddress")}</Label>
                <Input className="w-full" type="email" value={form.emailAddress} onChange={(e) => set("emailAddress", e.target.value)} />
              </div>
              {form.kind === "shared" ? (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t("mail.settings.targetMailbox")}</Label>
                  <Input className="w-full" value={form.targetMailboxAddress} onChange={(e) => set("targetMailboxAddress", e.target.value)} />
                </div>
              ) : null}
              {isOauth && form.id ? (
                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={oauthBusy}
                    onClick={() => void startOAuth(oauthProvider)}
                  >
                    {t("mail.settings.reconnect")}
                  </Button>
                </div>
              ) : null}
            </div>

            {/* Serverzugang */}
            {isEws ? (
              <div className="grid grid-cols-1 gap-x-4 gap-y-4 border-t pt-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>{t("mail.settings.ewsUrl")}</Label>
                  <Input
                    className="w-full"
                    value={form.ewsUrl}
                    onChange={(e) => set("ewsUrl", e.target.value)}
                    placeholder={t("mail.settings.ewsUrlPlaceholder")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("mail.settings.authMethod")}</Label>
                  <Select value={form.authMethod} onValueChange={(v) => set("authMethod", (v ?? "ntlm") as AccountForm["authMethod"])} items={authMethodItems}>
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ntlm">{t("mail.settings.authNtlm")}</SelectItem>
                      <SelectItem value="basic">{t("mail.settings.authBasic")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ) : null}

            {isImap ? (
              <div className="grid grid-cols-1 gap-x-4 gap-y-4 border-t pt-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("mail.settings.imapHost")}</Label>
                  <Input className="w-full" value={form.imapHost} onChange={(e) => set("imapHost", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("mail.settings.imapPort")}</Label>
                  <Input className="w-full" inputMode="numeric" value={form.imapPort} onChange={(e) => set("imapPort", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("mail.settings.smtpHost")}</Label>
                  <Input className="w-full" value={form.smtpHost} onChange={(e) => set("smtpHost", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("mail.settings.smtpPort")}</Label>
                  <Input className="w-full" inputMode="numeric" value={form.smtpPort} onChange={(e) => set("smtpPort", e.target.value)} />
                </div>
              </div>
            ) : null}

            {/* Anmeldung */}
            {!isOauth ? (
              <div className="grid grid-cols-1 gap-x-4 gap-y-4 border-t pt-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("mail.settings.username")}</Label>
                  <Input className="w-full" autoComplete="off" value={form.username} onChange={(e) => set("username", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("mail.settings.password")}</Label>
                  <Input className="w-full" type="password" autoComplete="new-password" value={form.password} onChange={(e) => set("password", e.target.value)} />
                  {form.id ? (
                    <p className="text-xs text-muted-foreground">{t("mail.settings.passwordUnchangedHint")}</p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {/* Synchronisation & Optionen */}
            <div className="space-y-4 border-t pt-4">
              <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("mail.settings.syncMode")}</Label>
                  <Select value={form.syncMode} onValueChange={(v) => set("syncMode", (v ?? "push") as AccountForm["syncMode"])} items={syncModeItems}>
                    <SelectTrigger className="h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="push">{t("mail.settings.syncPush")}</SelectItem>
                      <SelectItem value="polling">{t("mail.settings.syncPolling")}</SelectItem>
                      <SelectItem value="manual">{t("mail.settings.syncManual")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-3">
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={form.allowSelfSigned} onCheckedChange={(v) => set("allowSelfSigned", v)} />
                  {t("mail.settings.allowSelfSigned")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={form.calendarSyncEnabled} onCheckedChange={(v) => set("calendarSyncEnabled", v)} />
                  {t("mail.settings.calendarSync")}
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={form.contactsSyncEnabled} onCheckedChange={(v) => set("contactsSyncEnabled", v)} />
                  {t("mail.settings.contactsSync")}
                </label>
              </div>
            </div>

            {form.id ? (
              <MailAccountAccessFields
                shareWithAllUsers={accessShareWithAll}
                shareWithAllRole={accessShareRole}
                connectedByName={accessConnectedBy}
                members={accessMembers}
                candidates={accessCandidates}
                onShareWithAllUsers={setAccessShareWithAll}
                onShareWithAllRole={setAccessShareRole}
                onMembersChange={setAccessMembers}
                t={t}
              />
            ) : null}

            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            </ModalDialogBody>

            <DialogFooter className={cn(formDialogFooterClass, "sm:justify-between")}>
              <Button variant="ghost" size="sm" onClick={() => setMode("picker")}>
                {t("mail.settings.back")}
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
                  {t("mail.settings.cancel")}
                </Button>
                <Button
                  size="sm"
                  disabled={busy || !form.displayName.trim() || !form.emailAddress.trim() || (isOauth && !form.id)}
                  onClick={() => void save()}
                >
                  {t("mail.settings.save")}
                </Button>
              </div>
            </DialogFooter>
          </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
