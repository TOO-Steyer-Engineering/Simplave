import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";

export default async function FinanceInvoicingPage() {
  const { t } = await getServerTranslator();
  return (
    <TreePageMain>
      <TreePageHeader title={t("settings.financeInvoicing")} />
      <TreePageSection>
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("common.comingSoon")}</p>
      </TreePageSection>
    </TreePageMain>
  );
}
