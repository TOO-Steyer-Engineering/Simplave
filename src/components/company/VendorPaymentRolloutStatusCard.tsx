"use client";

/**
 * VPRH-05: Kompakter Rollout-/Readiness-Überblick.
 * Zeigt organisatorische Einsatzbereitschaft des Vendor-Payment-Blocks.
 */

import Link from "next/link";
import { Routes } from "@/lib/routes";
import { useT } from "@/i18n/useT";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { cn } from "@/lib/utils";

type Props = {
  hasCompanyPrimary: boolean;
  vendorPaymentAccountCount: number;
  exportProfileCount: number;
  openProblematicRuns: number;
  finalizationGaps: number;
  preparedOnlyExport: boolean;
};

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        ok ? "bg-[var(--status-ok)]" : "bg-[var(--status-warn)]",
      )}
      aria-hidden
    />
  );
}

export function VendorPaymentRolloutStatusCard({
  hasCompanyPrimary,
  vendorPaymentAccountCount,
  exportProfileCount,
  openProblematicRuns,
  finalizationGaps,
  preparedOnlyExport,
}: Props) {
  const t = useT();
  const allOk =
    hasCompanyPrimary &&
    vendorPaymentAccountCount > 0 &&
    exportProfileCount > 0 &&
    openProblematicRuns === 0 &&
    finalizationGaps === 0;

  return (
    <section className="ui-section flex min-w-0 flex-col gap-3 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">
        {t("company.vendorPaymentRollout.title")}
      </h3>
      <div className="grid gap-2 text-xs text-[var(--shell-text-primary)]">
        <div className="flex items-center gap-2">
          <StatusDot ok={hasCompanyPrimary} />
          <span>{t("company.vendorPaymentRollout.primaryAccount")}</span>
          {!hasCompanyPrimary ? (
            <Link href={Routes.company.banking} className={shellInlineLinkClasses("text-xs")}>
              {t("company.vendorPaymentRollout.ctaBanking")}
            </Link>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <StatusDot ok={vendorPaymentAccountCount > 0} />
          <span>
            {t("company.vendorPaymentRollout.vendorPaymentAccounts")}: {vendorPaymentAccountCount}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <StatusDot ok={exportProfileCount > 0} />
          <span>
            {t("company.vendorPaymentRollout.exportProfiles")}: {exportProfileCount}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <StatusDot ok={openProblematicRuns === 0} />
          <span>
            {t("company.vendorPaymentRollout.openProblematicRuns")}: {openProblematicRuns}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <StatusDot ok={finalizationGaps === 0} />
          <span>
            {t("company.vendorPaymentRollout.finalizationGaps")}: {finalizationGaps}
          </span>
        </div>
        {preparedOnlyExport ? (
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="inline-block size-1.5 shrink-0 rounded-full bg-muted-foreground/40" aria-hidden />
            <span>{t("company.vendorPaymentRollout.preparedOnly")}</span>
          </div>
        ) : null}
      </div>
      {allOk && preparedOnlyExport ? (
        <p className="text-xs text-muted-foreground">{t("company.vendorPaymentRollout.readyInternally")}</p>
      ) : null}
    </section>
  );
}
