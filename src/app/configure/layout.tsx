import type { Viewport } from "next";
import { I18nProvider } from "@/i18n/I18nProvider";
import { getServerTranslator } from "@/i18n/server";
import { getDatabaseRuntimeSettings } from "@/lib/database/runtime.server";
import { INSTALLER_CHROME_COLOR } from "@/lib/theme/app-color-scheme";

export const viewport: Viewport = {
  themeColor: INSTALLER_CHROME_COLOR,
};

export default async function ConfigureLayout({ children }: { children: React.ReactNode }) {
  const settings = await getDatabaseRuntimeSettings();
  if (settings.provider === "self_hosted" && settings.configured) {
    try {
      const { ensureSelfHostedStackRunning } = await import(
        "@/lib/runtime/database-stack.server"
      );
      await ensureSelfHostedStackRunning();
    } catch {
      // Best effort – Setup-UI zeigt bei Bedarf den echten Docker-Status.
    }
  }

  const { locale, messages } = await getServerTranslator();
  return (
    <I18nProvider locale={locale} messages={messages}>
      <div className="ui-installer-surface">{children}</div>
    </I18nProvider>
  );
}
