import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";

export default async function ProjectsRiskCatalogPage() {
  const { t } = await getServerTranslator();
  return (
    <TreePageMain>
      <TreePageHeader title={t("settings.riskCatalog")} />
      <TreePageSection>
        <p className="text-sm text-[var(--shell-text-secondary)]">{t("common.comingSoon")}</p>
      </TreePageSection>
    </TreePageMain>
  );
}
