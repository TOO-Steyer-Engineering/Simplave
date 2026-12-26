"use client";
import { Button } from "@/components/ui/button";

import Link from "next/link";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import type { RuntimeEnforcementDecision } from "@/lib/legal/actions";

type Props = {
  decisions: RuntimeEnforcementDecision[];
  currentPath?: string;
};

export function LegalRuntimeHardBlockScreen({ decisions, currentPath }: Props) {
  const { t } = useI18n();
  const hardBlock = decisions.filter((d) => d.enforcementMode === "hard_block" && !d.accepted);
  if (hardBlock.length === 0) return null;

  const isLegalPath = currentPath?.startsWith("/settings/legal");
  if (isLegalPath) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--shell-card-bg)] p-6">
      <div className="max-w-md text-center">
        <p className="text-xl font-bold">{t("legal.settings.hardBlockTitle")}</p>
        <p className="mt-2 text-[var(--shell-text-secondary)]">
          {t("legal.settings.hardBlockBody")}
        </p>
        <ul className="mt-4 space-y-2 text-sm">
          {hardBlock.map((d) => (
            <li key={d.documentKind}>
              {d.documentKind.replace(/_/g, " ")} – {d.versionLabel ?? "–"}
            </li>
          ))}
        </ul>
        <Button variant="default" size="sm" nativeButton={false} render={<Link href={Routes.legal.settings.runtime} className="mt-6" />}>
          {t("legal.settings.acceptNow")}
        </Button>
      </div>
    </div>
  );
}
