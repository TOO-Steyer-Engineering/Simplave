import { createClient } from "@/lib/database/server";
import { getServerTranslator, getServerTranslatorForLocale } from "@/i18n/server";
import { TreePageHeader, TreePageMain } from "@/components/layout/tree-page";
import { FINANCE_MAIL_KINDS, type FinanceMailText } from "@/lib/finance/document-mail-template";
import { hasPermission, requireFinanceRead } from "@/lib/permissions/requirePermission";

import { FinanceMailTextsClient } from "./FinanceMailTextsClient";

const LOCALES = ["de", "en", "es", "fr", "it", "nl", "pl", "ru"] as const;

export default async function FinanceMailTextsPage() {
  const supabase = await createClient();
  await requireFinanceRead(supabase, "/dashboard?error=forbidden");
  const { t, locale } = await getServerTranslator();
  const { data: auth } = await supabase.auth.getUser();
  const { data: tenantId } = await supabase.rpc("current_tenant_id");

  const [settingsRes, profileRes, canEdit, translators] = await Promise.all([
    tenantId
      ? supabase.from("tenant_settings").select("finance_mail_texts").eq("tenant_id", tenantId).maybeSingle()
      : Promise.resolve({ data: null }),
    auth?.user
      ? supabase.from("profiles").select("finance_send_mode").eq("id", auth.user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    hasPermission(supabase, "settings.manage"),
    Promise.all(LOCALES.map((l) => getServerTranslatorForLocale(l))),
  ]);

  // Standardtexte je Sprache und Belegart (für Vorbelegung und „Standardtext verwenden“).
  const defaults: Record<string, Record<string, FinanceMailText>> = {};
  LOCALES.forEach((l, i) => {
    defaults[l] = Object.fromEntries(
      FINANCE_MAIL_KINDS.map((kind) => [
        kind,
        {
          subject: translators[i].t(`financeMail.defaults.${kind}.subject`),
          body: translators[i].t(`financeMail.defaults.${kind}.body`),
        },
      ]),
    );
  });
  const mode = (profileRes.data as { finance_send_mode?: string | null } | null)?.finance_send_mode ?? null;

  return (
    <TreePageMain>
      <TreePageHeader title={t("financeMail.settings.title")} />
      <FinanceMailTextsClient
        initialTexts={(settingsRes.data as { finance_mail_texts?: unknown } | null)?.finance_mail_texts ?? {}}
        defaults={defaults}
        locales={[...LOCALES]}
        initialLocale={(LOCALES as readonly string[]).includes(locale) ? locale : "de"}
        canEdit={canEdit}
        initialMode={mode === "simplave" || mode === "external" ? mode : null}
      />
    </TreePageMain>
  );
}
