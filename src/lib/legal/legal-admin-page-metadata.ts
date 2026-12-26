import { getServerTranslator } from "@/i18n/server";

export async function legalAdminPageMetadata(titleKey: string, descriptionKey: string) {
  const { t } = await getServerTranslator();
  return {
    title: t(titleKey),
    description: t(descriptionKey),
  };
}
