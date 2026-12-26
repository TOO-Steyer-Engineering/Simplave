import type { CompanyBankCorrespondentSnapshot } from "@/lib/company/company-bank-correspondent";
import type {
  CompanyBankAccount,
  CompanyBankAccountScope,
  CompanyBankSelectionSourceLevel,
} from "@/lib/company/company-bank-account-types";

export type PreviewEffectiveBankCard = {
  accountLabel: string;
  accountHolder: string;
  iban: string;
  bic: string | null;
  bankName: string;
  scope: CompanyBankAccountScope;
  selectionSourceLevel: Exclude<CompanyBankSelectionSourceLevel, "missing">;
  correspondent?: CompanyBankCorrespondentSnapshot | null;
};

export function previewEffectiveBankCard(
  account: CompanyBankAccount,
  correspondent?: CompanyBankCorrespondentSnapshot | null,
): PreviewEffectiveBankCard {
  return {
    accountLabel: account.accountLabel,
    accountHolder: account.accountHolder,
    iban: account.iban,
    bic: account.bic,
    bankName: account.bankName,
    scope: account.scope,
    selectionSourceLevel: "explicit",
    ...(correspondent !== undefined ? { correspondent } : {}),
  };
}
