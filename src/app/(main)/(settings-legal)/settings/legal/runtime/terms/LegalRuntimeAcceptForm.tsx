"use client";
import { Button } from "@/components/ui/button";

import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import { acceptActiveRuntimeLegalDocument } from "@/lib/legal/actions";
import { useState } from "react";

type Props = {
  tenantId: string | null;
  documentKind: string;
  versionId: string;
  locale: string;
};

export function LegalRuntimeAcceptForm({ tenantId, documentKind, versionId, locale }: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  if (!tenantId) return null;

  const handleAccept = async () => {
    setLoading(true);
    try {
      const res = await acceptActiveRuntimeLegalDocument({ tenantId, documentKind, versionId, locale });
      if (res.ok) router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-[var(--theme-card-accent-border)] ui-surface-brand-tint p-4 dark:border-[var(--shell-border-strong)] dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_12%,var(--shell-card-bg))]">
      <Button variant="default" size="sm" onClick={handleAccept} disabled={loading}>
        {loading ? "…" : t("legal.settings.acceptCurrentVersion")}
      </Button>
    </div>
  );
}
