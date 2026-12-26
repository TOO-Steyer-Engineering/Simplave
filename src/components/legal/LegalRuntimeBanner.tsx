"use client";
import { Button } from "@/components/ui/button";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import type { RuntimeEnforcementDecision } from "@/lib/legal/actions";

type Props = {
  decisions: RuntimeEnforcementDecision[];
  onAccept?: (versionId: string, documentKind: string) => void;
};

export function LegalRuntimeBanner({ decisions, onAccept }: Props) {
  const { t } = useI18n();
  const noticeOnly = decisions.filter((d) => d.enforcementMode === "notice_only" && !d.accepted);
  if (noticeOnly.length === 0) return null;

  return (
    <div className="border-b border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-4 py-3">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-[var(--status-warn-fg)]">
            {t("legal.settings.runtimeBannerTitle")}
          </p>
          <p className="text-xs text-[var(--status-warn-fg)]">
            {t("legal.settings.runtimeBannerBody")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {noticeOnly.map((d) => (
            <Button variant="warning" size="sm" nativeButton={false} render={<Link href={d.documentKind === "privacy_notice" ? Routes.legal.settings.runtimePrivacy : Routes.legal.settings.runtimeTerms} />} key={`${d.documentKind}-${d.activeVersionId}`}>
              {t("legal.settings.acceptNow")} – {d.documentKind.replace(/_/g, " ")}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
