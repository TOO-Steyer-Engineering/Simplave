import { I18nProvider } from "@/i18n/I18nProvider";
import { getServerTranslator } from "@/i18n/server";

export default async function SetupLayout({ children }: { children: React.ReactNode }) {
  const { locale, messages } = await getServerTranslator();
  return (
    <I18nProvider locale={locale} messages={messages}>
      {children}
    </I18nProvider>
  );
}
