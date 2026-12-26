import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { getUserLegalAcceptanceHistoryAction } from "@/lib/legal/actions";
import { getResolvedJurisdictionInfoAction } from "@/lib/legal/actions";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";

export const metadata = {
  title: "Verlauf",
  description: "Rechtsdokument-Verlauf",
};

export default async function SettingsLegalHistoryPage() {
  const { t, locale } = await getServerTranslator();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("tenant_id").eq("id", user.id).single()
    : { data: null };
  const jurisdictionInfo = user
    ? await getResolvedJurisdictionInfoAction(profile?.tenant_id ?? null, null, locale)
    : null;
  const history = user
    ? await getUserLegalAcceptanceHistoryAction(user.id, jurisdictionInfo?.jurisdictionCode ?? null)
    : [];
  const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, profile?.tenant_id ?? null));

  return (
    <div>
      <p className="mb-4 text-2xl font-bold">{t("legal.settings.history")}</p>
      <p className="mb-4 text-[var(--shell-text-secondary)]">
        Verlauf und Versionierung der Rechtsdokumente.
      </p>
      {!user ? (
        <p className="text-sm text-[var(--shell-text-muted)]">Bitte anmelden, um den Verlauf zu sehen.</p>
      ) : history.length === 0 ? (
        <p className="text-sm text-[var(--shell-text-muted)]">Keine Akzeptanz-Historie vorhanden.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--shell-border-subtle)]">
                <th className="py-2 text-left font-medium">{t("legal.settings.version")}</th>
                <th className="py-2 text-left font-medium">Document kind</th>
                <th className="py-2 text-left font-medium">Jurisdiction</th>
                <th className="py-2 text-left font-medium">{t("legal.settings.effectiveFrom")}</th>
                <th className="py-2 text-left font-medium">{t("legal.settings.publishedAt")}</th>
                <th className="py-2 text-left font-medium">{t("legal.settings.current")}</th>
                <th className="py-2 text-left font-medium">{t("legal.settings.acceptedAt")}</th>
                <th className="py-2 text-left font-medium">{t("legal.settings.acceptanceStatus")}</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={`${h.documentKind}-${h.versionId}`} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="py-2">{h.versionLabel}</td>
                  <td className="py-2">{h.documentKind}</td>
                  <td className="py-2">{h.jurisdictionCode}</td>
                  <td className="py-2">{h.effectiveFrom ? fmt.date(h.effectiveFrom) : "–"}</td>
                  <td className="py-2">{h.publishedAt ? fmt.dateTime(h.publishedAt) : "–"}</td>
                  <td className="py-2">{h.isCurrent ? "✓" : "–"}</td>
                  <td className="py-2">{h.acceptedAt ? fmt.dateTime(h.acceptedAt) : "–"}</td>
                  <td className="py-2">{h.acceptedAt ? t("legal.settings.acceptanceStatusAccepted") : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
