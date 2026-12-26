import Link from "next/link";
import { AttachmentViewerFoundationNotice } from "@/components/documents/AttachmentViewerFoundationNotice";
import { AttachmentSurfaceSection } from "@/components/documents/AttachmentSurfaceSection";
import { buttonClasses } from "@/components/ui/button-classes";
import { getServerTranslator } from "@/i18n/server";
import { Routes } from "@/lib/routes";
import type { LinkedDocumentListRow } from "@/lib/documents/linked-documents-query";

function statusLabel(
  t: (key: string) => string,
  status: string
): string {
  switch (status) {
    case "draft":
      return t("documentsPlatform.status.draft");
    case "ingested":
      return t("documentsPlatform.status.ingested");
    case "under_review":
      return t("documentsPlatform.status.under_review");
    case "validated":
      return t("documentsPlatform.status.validated");
    case "archived":
      return t("documentsPlatform.status.archived");
    case "deletion_scheduled":
      return t("documentsPlatform.status.deletion_scheduled");
    default:
      return status;
  }
}

function confidentialityLabel(t: (key: string) => string, c: string): string {
  switch (c) {
    case "internal":
      return t("documentsPlatform.linkedRead.confidentiality.internal");
    case "restricted":
      return t("documentsPlatform.linkedRead.confidentiality.restricted");
    case "highly_restricted":
      return t("documentsPlatform.linkedRead.confidentiality.highly_restricted");
    default:
      return c;
  }
}

/**
 * Schreibgeschützte eingebettete Liste verknüpfter Plattform-Dokumente (Phase 3).
 * Kein zweites DMS — nur Titel, Status, Vertraulichkeit, Zeitstempel, Link zur zentralen Detail-Route.
 */
export async function LinkedDocumentsReadOnlySection({
  access,
  rows,
  hubPrefillHref,
  showHubCta = true,
}: {
  access: "list" | "empty" | "no_permission" | "invalid_anchor";
  rows: LinkedDocumentListRow[];
  hubPrefillHref: string;
  showHubCta?: boolean;
}) {
  const { t } = await getServerTranslator();

  return (
    <AttachmentSurfaceSection
      title={t("documentsPlatform.linkedRead.sectionTitle")}
      titleId="linked-documents-readonly-heading"
    >
      {access === "no_permission" ? (
        <p className="mt-2 text-xs ui-text-secondary">
          {t("documentsPlatform.linkedRead.noPermission")}
        </p>
      ) : null}

      {access === "invalid_anchor" ? (
        <p className="mt-2 text-xs ui-text-secondary">
          {t("documentsPlatform.linkedRead.invalidAnchor")}
        </p>
      ) : null}

      {access === "empty" ? (
        <p className="mt-2 text-xs ui-text-secondary">{t("documentsPlatform.linkedRead.empty")}</p>
      ) : null}

      {access === "list" && rows.length > 0 ? (
        <ul className="mt-3 divide-y divide-[var(--shell-border-subtle)]">
          {rows.map((row) => (
            <li key={row.id} className="py-2.5 first:pt-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link href={Routes.documentsPlatform.document(row.id)} className="text-sm font-medium ui-link">
                  {row.title}
                </Link>
                <span className="text-xs ui-text-muted">
                  {t("documentsPlatform.linkedRead.updatedAtLabel")}{" "}
                  {new Date(row.updated_at).toLocaleString()}
                </span>
              </div>
              <p className="mt-0.5 text-xs ui-text-secondary">
                {t("documentsPlatform.statusLabel")}: {statusLabel(t, row.status)} ·{" "}
                {t("documentsPlatform.linkedRead.confidentialityLabel")}:{" "}
                {confidentialityLabel(t, row.confidentiality)}
                {row.matchVia === "both" ? (
                  <span className="ui-text-muted">
                    {" "}
                    ({t("documentsPlatform.linkedRead.matchBothNote")})
                  </span>
                ) : null}
              </p>
              {row.matchVia === "secondary" &&
              row.primary_entity_type &&
              row.primary_entity_type !== "none" ? (
                <p className="mt-0.5 text-xs ui-text-muted">
                  {t("documentsPlatform.linkedRead.primaryHintLabel")}: {row.primary_entity_type}
                  {row.primary_entity_id ? ` / ${row.primary_entity_id}` : ""}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {showHubCta ? (
        <p className="mt-3">
          <Link href={hubPrefillHref} className={buttonClasses({ variant: "outline", size: "xs" })}>
            {t("documentsPlatform.linkedRead.hubCta")}
          </Link>
        </p>
      ) : null}

      {access === "list" || access === "empty" ? (
        <AttachmentViewerFoundationNotice text={t("documentsPlatform.linkedRead.viewerFoundationNote")} />
      ) : null}
    </AttachmentSurfaceSection>
  );
}
