import { legalAdminPageMetadata } from "@/lib/legal/legal-admin-page-metadata";
import { getServerTranslator } from "@/i18n/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Routes } from "@/lib/routes";
import { createClient } from "@/lib/database/server";
import { loadEffectiveRegionalSettings, regionalFormatters } from "@/lib/regional";
import {
  getJurisdictionDocumentAdminDetailAction,
  getJurisdictionContentPackCompletenessAction,
  getLegalDocumentSectionsAction,
  getLegalConsistencyDashboardAction,
} from "@/lib/legal/actions";
import { LegalDocumentPublishPanel } from "@/components/legal/LegalDocumentPublishPanel";
import { LegalDocumentDetailClient } from "./LegalDocumentDetailClient";
import { LegalDocumentSectionsPanel } from "@/components/legal/LegalDocumentSectionsPanel";

export async function generateMetadata() {
  return legalAdminPageMetadata(
    "legal.settings.adminUi.pages.documentDetail.title",
    "legal.settings.adminUi.pages.documentDetail.description",
  );
}

export default async function LegalAdminDocumentEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ documentId: string }>;
  searchParams: Promise<{ previewLocale?: string }>;
}) {
  const { documentId } = await params;
  const { previewLocale } = await searchParams;
  const { t } = await getServerTranslator();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user ? await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle() : { data: null };
  const fmt = regionalFormatters(await loadEffectiveRegionalSettings(supabase, (profile as { tenant_id?: string } | null)?.tenant_id));

  const detail = await getJurisdictionDocumentAdminDetailAction(
    documentId,
    previewLocale ?? null
  );

  if (!detail) notFound();

  const { document, versions, locales, publisherRequirements, previewContent } = detail;
  const [completenessList, consistencyFindings] = await Promise.all([
    getJurisdictionContentPackCompletenessAction(document.jurisdictionCode),
    getLegalConsistencyDashboardAction(document.jurisdictionCode),
  ]);
  const docCompleteness = completenessList.find((c) => c.documentKind === document.documentKind);
  const docConsistencyFindings = consistencyFindings.filter(
    (f) =>
      !f.relatedDocumentKinds?.length ||
      f.relatedDocumentKinds.includes(document.documentKind)
  );
  const currentVersion = versions.find((v) => v.status === "published");
  const draftOrReviewVersion = versions.find(
    (v) => v.status === "draft" || v.status === "review"
  );
  const versionToPublish = draftOrReviewVersion ?? currentVersion;
  const previewLoc = previewLocale ?? locales[0]?.locale ?? "de";
  const sections = versionToPublish
    ? await getLegalDocumentSectionsAction(versionToPublish.id, previewLoc)
    : [];
  const lastCheck = (versionToPublish?.publishCheckResult ?? null) as {
    isPublishable?: boolean;
    errors?: string[];
    warnings?: string[];
    checkedFields?: string[];
    items?: unknown[];
    jurisdictionCode?: string;
    documentKind?: string;
    versionId?: string;
    checkedAt?: string;
  } | null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
              </div>
      <p className="text-2xl font-bold">
        {t("legal.settings.admin.documents")} – {document.documentKind} ({document.jurisdictionCode})
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-4">
            <p className="text-sm">
              <strong>{t("legal.settings.jurisdiction")}:</strong> {document.jurisdictionCode} |{" "}
              <strong>{t("legal.settings.locale")}:</strong> {document.documentType} | Slug:{" "}
              {document.slug}
            </p>
          </div>

          <div>
            <h2 className="mb-2 text-lg font-medium">{t("legal.settings.version")}</h2>
            <ul className="space-y-2 text-sm">
              {versions.map((v) => (
                <li key={v.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 break-words">{v.versionLabel}</span>
                    <span className="rounded bg-[var(--shell-muted-bg)] px-1.5 py-0.5 text-xs">
                      {v.status}
                    </span>
                    {v.publishedAt && (
                      <span className="text-[var(--shell-text-muted)]">
                        {fmt.dateTime(v.publishedAt)}
                      </span>
                    )}
                  </div>
                  {v.changeSummary && (
                    <p className="mt-1 text-[var(--shell-text-secondary)]">
                      <strong>{t("legal.settings.changeSummary")}:</strong> {v.changeSummary}
                    </p>
                  )}
                  {v.reviewedAt && (
                    <p className="mt-1 text-xs text-[var(--shell-text-muted)]">
                      {t("legal.settings.reviewedBy")} / {t("legal.settings.reviewedAt")}:{" "}
                      {fmt.dateTime(v.reviewedAt)}
                    </p>
                  )}
                  {v.containsPlaceholderContent && (
                    <p className="mt-1 text-[var(--status-warn-fg)]">
                      {t("legal.settings.containsPlaceholderContent")}
                    </p>
                  )}
                  {v.authoringStatusNote && (
                    <p className="mt-1 text-xs italic text-[var(--shell-text-muted)]">{v.authoringStatusNote}</p>
                  )}
                  {v.internalQaStatus && (
                    <p className="mt-1 text-xs">
                      <strong>{t("legal.settings.internalQaStatus")}:</strong>{" "}
                      <span className="rounded bg-[var(--shell-muted-bg)] px-1 py-0.5">{v.internalQaStatus}</span>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {docCompleteness && (
            <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4">
              <h2 className="mb-2 text-sm font-medium">{t("legal.settings.completeness")}</h2>
              <p className="text-sm">
                {t("legal.settings.requiredSections")}: {docCompleteness.requiredSectionsPresent}/{docCompleteness.requiredSectionsTotal}
              </p>
              {docCompleteness.missingSectionKeys.length > 0 && (
                <p className="mt-1 text-sm text-[var(--status-warn-fg)]">
                  {t("legal.settings.missingSections")}: {docCompleteness.missingSectionKeys.join(", ")}
                </p>
              )}
            </div>
          )}

          {docConsistencyFindings.length > 0 && (
            <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-4">
              <h2 className="mb-2 text-sm font-medium">{t("legal.settings.consistencyFindings")}</h2>
              <ul className="list-inside list-disc text-sm">
                {docConsistencyFindings.map((f) => (
                  <li key={f.id} className={f.severity === "fail" ? "text-[var(--status-bad-fg)]" : "text-[var(--status-warn-fg)]"}>
                    [{f.severity}] {f.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h2 className="mb-2 text-lg font-medium">{t("legal.settings.publisherRequirements")}</h2>
            <ul className="list-inside list-disc text-sm text-[var(--shell-text-secondary)]">
              {publisherRequirements.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>

          <LegalDocumentPublishPanel
            documentId={documentId}
            jurisdictionCode={document.jurisdictionCode}
            documentKind={document.documentKind}
            currentVersionId={versionToPublish?.id ?? null}
            currentVersionStatus={versionToPublish?.status ?? null}
            lastPublishCheckResult={
              lastCheck
                ? ({
                    isPublishable: lastCheck.isPublishable,
                    errors: lastCheck.errors ?? [],
                    warnings: lastCheck.warnings ?? [],
                    checkedFields: lastCheck.checkedFields ?? [],
                    items: lastCheck.items ?? [],
                    jurisdictionCode: lastCheck.jurisdictionCode ?? document.jurisdictionCode,
                    documentKind: lastCheck.documentKind ?? document.documentKind,
                    versionId: lastCheck.versionId ?? versionToPublish?.id ?? "",
                    checkedAt: lastCheck.checkedAt ?? new Date().toISOString(),
                  } as import("@/lib/legal/validate-publish").PublishCheckResult)
                : null
            }
          />
        </div>

        <div className="space-y-6">
          <LegalDocumentSectionsPanel
            documentId={documentId}
            jurisdictionCode={document.jurisdictionCode}
            documentKind={document.documentKind}
            versionId={versionToPublish?.id ?? null}
            locale={previewLoc}
            sections={sections}
            availableLocales={[...new Set(locales.map((l) => l.locale))]}
          />
          <LegalDocumentDetailClient
            documentId={documentId}
            jurisdictionCode={document.jurisdictionCode}
            availableLocales={[...new Set(locales.map((l) => l.locale))]}
            previewContent={previewContent}
            previewLocale={previewLocale ?? undefined}
          />
        </div>
      </div>
    </div>
  );
}
