"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useT } from "@/i18n/useT";
import { StatusBadge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";
import {
  ConfigurePanelShell,
} from "@/components/system/ConfigurePanelShell";
import { InstallerConfigDialog } from "@/components/system/InstallerConfigDialog";
import { ConfigureStatusRow } from "@/components/system/ConfigureStatusRow";
import {
  useRegisterInstallerTabBadges,
  type InstallerTabBadge,
} from "@/components/system/configure-installer-tab-badges";
import { resolveFirstSetupErrorMessage } from "@/components/system/first-setup-errors";
import { FirstSetupForm } from "@/components/system/FirstSetupForm";
import type { ConfigureAdminSummary } from "@/lib/setup/first-setup.server";

type AdminConfigCardClientProps = {
  summary: ConfigureAdminSummary;
  className?: string;
  embedded?: boolean;
};

export function AdminConfigCardClient({
  summary,
  className,
  embedded = false,
}: AdminConfigCardClientProps) {
  const t = useT();
  const sp = useSearchParams();
  const errorMsg = resolveFirstSetupErrorMessage(sp.get("error"), t);
  const [open, setOpen] = React.useState(false);

  const configured = summary.configured;
  const pendingLabel = t("configureAdmin.status.pending");

  React.useEffect(() => {
    if (errorMsg && !configured) {
      setOpen(true);
    }
  }, [errorMsg, configured]);

  const statusPillLabel = configured
    ? t("configureAdmin.status.configured")
    : t("configureAdmin.status.notConfigured");

  const installerTabBadges = React.useMemo<InstallerTabBadge[]>(
    () => [
      {
        ok: configured,
        label: statusPillLabel,
        hint: t("configureInstaller.tabBadgeHints.adminConfigured"),
      },
    ],
    [configured, statusPillLabel, t],
  );
  useRegisterInstallerTabBadges("admin", embedded ? installerTabBadges : null);

  return (
    <>
      <ConfigurePanelShell
        embedded={embedded}
        className={className}
        header={
          <>
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-[var(--shell-text-primary)]">
                {t("configureAdmin.cardTitle")}
              </h2>
              <p className="text-xs text-[var(--shell-text-muted)]">
                {configured ? t("configureAdmin.readySubtitle") : t("configureAdmin.subtitle")}
              </p>
            </div>
            {!embedded ? (
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge ok={configured}>{statusPillLabel}</StatusBadge>
              </div>
            ) : null}
          </>
        }
        status={
            <dl className="min-w-0 space-y-2">
            <ConfigureStatusRow
              label={t("configureAdmin.status.companyLabel")}
              value={summary.companyName ?? pendingLabel}
            />
            <ConfigureStatusRow
              label={t("configureAdmin.status.adminLabel")}
              value={summary.adminDisplayName ?? pendingLabel}
            />
            <ConfigureStatusRow
              label={t("configureAdmin.status.emailLabel")}
              value={summary.adminEmail ?? pendingLabel}
              copyable={Boolean(summary.adminEmail)}
            />
          </dl>
        }
        footer={
          configured ? (
            <Link
              href="/auth/login"
              className={buttonClasses({
                variant: "primary",
                className: "installer-primary-solid no-underline",
              })}
            >
              {t("configureDatabase.actions.toLogin")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className={buttonClasses({ variant: "primary" })}
            >
              {t("configureAdmin.actions.setup")}
            </button>
          )
        }
      />

      {open && !configured ? (
        <InstallerConfigDialog
          open={open}
          onOpenChange={setOpen}
          title={t("configureAdmin.modal.title")}
          description={t("configureAdmin.modal.description")}
        >
          <FirstSetupForm
            variant="card"
            dialogFooter
            errorReturnPath="/configure/database"
            errorMsg={errorMsg}
            idPrefix="configure-admin-modal"
          />
        </InstallerConfigDialog>
      ) : null}
    </>
  );
}
