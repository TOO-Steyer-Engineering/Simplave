import { loadBranding } from "@/app/(main)/company/branding/actions";
import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { DesignClient } from "./DesignClient";

export default async function SettingsDesignPage() {
  const { branding } = await loadBranding();
  const { t } = await getServerTranslator();
  return (
    <TreePageMain>
      <TreePageHeader title={t("nav.appDesign")} />
      <TreePageSection variant="structured">
        <DesignClient initialBranding={branding} />
      </TreePageSection>
    </TreePageMain>
  );
}
