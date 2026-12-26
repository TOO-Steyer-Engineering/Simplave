import { getServerTranslator } from "@/i18n/server";
import { AiConfigCard } from "@/components/system/AiConfigCard";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
  treePageSectionStackClass,
} from "@/components/layout/tree-page";

export default async function DataHostingAiPage() {
  const { t } = await getServerTranslator();

  return (
    <TreePageMain>
      <TreePageHeader title={t("configureAi.title")} />
      <TreePageSection variant="structured" className={treePageSectionStackClass}>
        <p className="mb-6 max-w-3xl text-sm text-[var(--shell-text-secondary)]">
          {t("configureAi.intro")}
        </p>
        <AiConfigCard />
      </TreePageSection>
    </TreePageMain>
  );
}
