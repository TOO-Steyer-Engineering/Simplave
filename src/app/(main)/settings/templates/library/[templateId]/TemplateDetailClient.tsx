"use client";

import { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/I18nProvider";
import { mapErrorToMessage } from "@/lib/errors/mapError";
import { Button } from "@/components/ui/button";
import { CompanyBankSelector } from "@/components/company/CompanyBankSelector";
import type { CompanyBankAccount } from "@/lib/company/company-bank-account-types";
import { useSaveFeedback } from "@/components/save-state";
import { TreePageSection } from "@/components/layout/tree-page";
import { updateTemplateMeta, type DocumentTypeRow, type TemplateDetailData } from "../actions";

type CustomerOption = { id: string; name: string };

type Props = {
  detail: TemplateDetailData;
  docTypes: DocumentTypeRow[];
  customers: CustomerOption[];
  companyBankAccounts: CompanyBankAccount[];
};

export function TemplateDetailClient({
  detail,
  companyBankAccounts,
}: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [bankAccountId, setBankAccountId] = useState<string | null>(
    detail.bank_account_id ?? null
  );
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setBankAccountId(detail.bank_account_id ?? null);
  }, [detail.bank_account_id]);

  function handleSaveBank() {
    startTransition(async () => {
      const res = await updateTemplateMeta(detail.id, {
        bank_account_id: bankAccountId,
      });
      if (res.ok) {
        showPersistSuccess();
        router.refresh();
      } else {
        showPersistError(
          mapErrorToMessage(t, {
            error_code: res.error_code,
            error_message: res.error,
          })
        );
      }
    });
  }

  const bankDirty = (detail.bank_account_id ?? null) !== bankAccountId;

  return (
    <div className="space-y-6">
      <p className="text-sm text-[var(--shell-text-secondary)]">
        Template: {detail.name} • Status: {detail.status}
      </p>

      <TreePageSection title={t("templates.detail.bankSection")}>
        <p className="text-xs text-[var(--shell-text-muted)] mb-4">
          {t("templates.detail.bankHint")}
        </p>
        <div className="flex flex-wrap items-end gap-2">
          <CompanyBankSelector
            accounts={companyBankAccounts}
            value={bankAccountId}
            onChange={setBankAccountId}
            disabled={pending}
          />
          {bankDirty && (
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleSaveBank}
              disabled={pending}
            >
              {pending ? t("common.saving") : t("common.save")}
            </Button>
          )}
        </div>
      </TreePageSection>
    </div>
  );
}
