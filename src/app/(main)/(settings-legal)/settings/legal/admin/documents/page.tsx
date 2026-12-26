import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { getJurisdictionDocumentAdminListAction } from "@/lib/legal/actions";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import {
  LEGAL_JURISDICTION_ORDER,
  legalJurisdictionLabelKey,
} from "@/lib/legal/legal-jurisdictions";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.documents.title",
    "legal.settings.adminUi.pages.documents.description",
  );
}

function PublishCheckBadge({
  status,
  t,
}: {
  status: "passed" | "failed" | "warnings" | "not-run" | null;
  t: (k: string) => string;
}) {
  if (!status) return <span className="text-[var(--shell-text-muted)]">—</span>;
  const map: Record<string, string> = {
    passed: "legal.settings.publishCheck.passed",
    failed: "legal.settings.publishCheck.failed",
    warnings: "legal.settings.publishCheck.warnings",
    "not-run": "legal.settings.publishCheck.notRun",
  };
  const key = map[status] ?? status;
  const colors: Record<string, string> = {
    passed: "ui-status ui-status--ok",
    failed: "ui-status ui-status--bad",
    warnings: "ui-status ui-status--warn",
    "not-run": "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
  };
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-medium ${colors[status] ?? colors["not-run"]}`}
    >
      {t(key)}
    </span>
  );
}

export default async function LegalAdminDocumentsPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user ? await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle() : { data: null };
  const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, (profile as { tenant_id?: string } | null)?.tenant_id));
  const items = await getJurisdictionDocumentAdminListAction();

  const byJurisdiction = new Map<string, typeof items>();
  for (const item of items) {
    const list = byJurisdiction.get(item.jurisdictionCode) ?? [];
    list.push(item);
    byJurisdiction.set(item.jurisdictionCode, list);
  }

  const orderedJurisdictions = LEGAL_JURISDICTION_ORDER.filter((j) => byJurisdiction.has(j));

  return (
    <div className="space-y-6">
      <p className="text-2xl font-bold">{t("legal.settings.admin.documents")}</p>
      {orderedJurisdictions.map((jurCode) => {
        const docs = byJurisdiction.get(jurCode) ?? [];
        const labelKey = legalJurisdictionLabelKey(jurCode);
        const translated = t(labelKey);
        const label = translated === labelKey ? jurCode : translated;
        return (
          <div key={jurCode} className="space-y-2">
            <h2 className="text-lg font-semibold text-[var(--shell-text-primary)]">
              {label} ({jurCode})
            </h2>
            <div className="overflow-x-auto rounded-lg border border-[var(--shell-border-subtle)]">
              <table className="min-w-full divide-y divide-[var(--shell-border-subtle)]">
                <thead className="bg-[var(--color-neutral-100)]">
                  <tr>
                    <th className="px-4 py-2 text-left text-sm font-medium">
                      {t("legal.settings.version")}
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium">
                      {t("legal.settings.currentVersion")}
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium">{t("common.status")}</th>
                    <th className="px-4 py-2 text-left text-sm font-medium">
                      {t("legal.settings.availableLocales")}
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium">
                      {t("legal.settings.effectiveFrom")}
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium">
                      {t("legal.settings.publishedAt")}
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium">
                      {t("legal.settings.publishCheck.title")}
                    </th>
                    <th className="px-4 py-2 text-left text-sm font-medium">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--shell-border-subtle)]">
                  {docs.map((d) => (
                    <tr key={d.id} className="bg-[var(--shell-card-bg)]">
                      <td className="px-4 py-2">{d.documentKind}</td>
                      <td className="px-4 py-2">{d.currentVersionLabel ?? "—"}</td>
                      <td className="px-4 py-2">{d.status ?? "—"}</td>
                      <td className="px-4 py-2">
                        {d.availableLocales.length ? d.availableLocales.join(", ") : "—"}
                      </td>
                      <td className="px-4 py-2">
                        {d.effectiveFrom
                          ? fmt.date(d.effectiveFrom)
                          : "—"}
                      </td>
                      <td className="px-4 py-2">
                        {d.publishedAt
                          ? fmt.dateTime(d.publishedAt)
                          : "—"}
                      </td>
                      <td className="px-4 py-2">
                        <PublishCheckBadge status={d.publishCheckSummary} t={t} />
                      </td>
                      <td className="px-4 py-2">
                        <Link
                          href={Routes.legal.admin.document(d.id)}
                          className="ui-link"
                        >
                          {t("common.edit")}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      {items.length === 0 && (
        <p className="text-[var(--shell-text-secondary)]">{t("legal.settings.adminUi.noLegalDocuments")}</p>
      )}
    </div>
  );
}
