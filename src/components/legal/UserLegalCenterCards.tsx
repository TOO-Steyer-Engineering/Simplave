"use client";
import { Button } from "@/components/ui/button";

import Link from "next/link";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import type { UserLegalCenterItem } from "@/lib/legal/actions";

type Props = {
  items: UserLegalCenterItem[];
  jurisdictionCode: string;
  locale: string;
  onAccept?: (versionId: string, documentKind: string) => void;
};

export function UserLegalCenterCards({ items, jurisdictionCode, locale, onAccept }: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const byKind = items.reduce<Record<string, UserLegalCenterItem[]>>((acc, i) => {
    if (!acc[i.documentKind]) acc[i.documentKind] = [];
    acc[i.documentKind].push(i);
    return acc;
  }, {});

  const privacyHref = Routes.legal.settings.runtimePrivacy;
  const termsHref = Routes.legal.settings.runtimeTerms;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(["privacy_notice", "terms"] as const).map((kind) => {
        const list = byKind[kind] ?? [];
        const active = list.find((i) => i.isActive);
        const href = kind === "privacy_notice" ? privacyHref : termsHref;

        return (
          <div
            key={kind}
            className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4"
          >
            <h3 className="font-medium">{kind.replace(/_/g, " ")}</h3>
            <p className="text-xs text-[var(--shell-text-muted)]">{t("legal.settings.activeJurisdiction")}: {jurisdictionCode}</p>
            {active && (
              <>
                <p className="mt-2 text-sm">
                  {t("legal.settings.activeVersion")}: {active.versionLabel ?? "–"}
                </p>
                {active.effectiveFrom && (
                  <p className="text-xs text-[var(--shell-text-muted)]">
                    {t("legal.settings.effectiveFrom")}: {fmt.date(active.effectiveFrom)}
                  </p>
                )}
                <p className="mt-1 text-sm">
                  {active.accepted ? (
                    <span className="text-[var(--status-ok-fg)]">
                      ✓ {t("legal.settings.acceptedAt")}: {active.acceptedAt ? fmt.dateTime(active.acceptedAt) : "–"}
                    </span>
                  ) : (
                    <span className="text-[var(--status-warn-fg)]">
                      {t("legal.settings.pendingAcceptance")}
                    </span>
                  )}
                </p>
                {!active.accepted && active.versionId && (
                  <Button variant="default" size="sm" nativeButton={false} render={<Link href={href} className="mt-2" />}>
                    {t("legal.settings.acceptCurrentVersion")}
                  </Button>
                )}
              </>
            )}
            {list.length > 1 && (
              <div className="mt-3 border-t border-[var(--shell-border-subtle)] pt-2">
                <p className="text-xs font-medium text-[var(--shell-text-muted)]">{t("legal.settings.history")}</p>
                {list.filter((i) => !i.isActive).slice(0, 3).map((i) => (
                  <p key={i.versionId} className="text-xs text-[var(--shell-text-muted)]">
                    {i.versionLabel} – {i.accepted ? "✓" : "–"}
                  </p>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
