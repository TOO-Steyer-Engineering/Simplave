"use client";
import { Button } from "@/components/ui/button";

import { useI18n } from "@/i18n/I18nProvider";
import { acceptLegalDocument } from "@/lib/legal/actions";
import { useTransition } from "react";

type LegalAcceptanceBannerProps = {
  documentType: string;
  versionId: string;
  locale: string;
  onAccepted?: () => void;
};

export function LegalAcceptanceBanner({
  documentType,
  versionId,
  locale,
  onAccepted,
}: LegalAcceptanceBannerProps) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();

  const handleAccept = () => {
    startTransition(async () => {
      await acceptLegalDocument(versionId, locale, "settings");
      onAccepted?.();
    });
  };

  return (
    <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4">
      <p className="mb-2 text-sm font-medium">
        {documentType === "privacy" ? t("legal.privacy.title") : t("legal.terms.title")} – {t("legal.settings.accept")} erforderlich
      </p>
      <Button variant="warning" size="sm" onClick={handleAccept} disabled={pending}>
        {pending ? "…" : t("legal.settings.accept")}
      </Button>
    </div>
  );
}
