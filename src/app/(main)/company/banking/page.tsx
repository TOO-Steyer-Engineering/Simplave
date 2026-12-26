import { getServerTranslator } from "@/i18n/server";
import { CompanyPageMain } from "@/components/company/CompanyPage";
import { loadCompanyBankingData, loadDropReadinessReport } from "./actions";
import { CompanyBankingClient } from "./CompanyBankingClient";

export default async function CompanyBankingPage() {
  const { t } = await getServerTranslator();
  const [data, dropReadiness] = await Promise.all([
    loadCompanyBankingData(),
    loadDropReadinessReport(),
  ]);

  const pageHint = {
    title: t("nav.banking"),
    body: [
      t("company.bankingDesc"),
      t("company.banking.domainSeparation.hint"),
      t("company.banking.capabilities.preparedNoActiveExport"),
    ].join("\n\n"),
  };

  return (
    <CompanyPageMain className="min-h-0 flex-1 overflow-hidden">
      {data.error ? (
        <p className="text-sm text-[var(--status-bad-fg)]">{data.error}</p>
      ) : (
        <CompanyBankingClient
          initialAccounts={data.accounts}
          legalEntities={data.legalEntities}
          locations={data.locations}
          bankingStatus={data.bankingStatus}
          dropReadinessResult={dropReadiness.result}
          usageSummaries={data.usageSummaries}
          capabilitiesMap={data.capabilitiesMap}
          readinessMap={data.readinessMap}
          correspondentsByAccountId={data.correspondentsByAccountId}
          pageHint={pageHint}
        />
      )}
    </CompanyPageMain>
  );
}
