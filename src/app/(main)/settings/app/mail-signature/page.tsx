import { getServerTranslator } from "@/i18n/server";
import {
  TreePageHeader,
  TreePageMain,
  TreePageSection,
} from "@/components/layout/tree-page";
import { MailSignatureEditor } from "@/components/mail/MailSignatureEditor";

export default async function SettingsMailSignaturePage() {
  const { t } = await getServerTranslator();

  return (
    <TreePageMain>
      <TreePageHeader title={t("nav.appMailSignature")} />
      <TreePageSection variant="structured">
        <MailSignatureEditor />
      </TreePageSection>
    </TreePageMain>
  );
}
