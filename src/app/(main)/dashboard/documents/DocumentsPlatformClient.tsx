"use client";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { useI18n } from "@/i18n/I18nProvider";
import { Routes } from "@/lib/routes";
import { DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS } from "@/lib/documents/documents-hub-filter-and-taxonomy-runtime-use";
import { DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES } from "@/lib/documents/documents-hub-visibility-filter-taxonomy-foundation";
import { createPlatformDocumentWithUpload } from "./actions";
import { DocumentsPlatformBrowseTable } from "./DocumentsPlatformBrowseTable";
import type { DocumentsHubRow } from "@/lib/documents/documents-hub-attachment-read-model";

/** Hub-Listenzeile inkl. Read-Model-Foundation für kanonischen Attachment-Bezug. */
export type PlatformDocumentRow = DocumentsHubRow;

export type DocumentsHubListFilterDefaults = {
  q: string;
  pet: string;
  date_from: string;
  date_to: string;
};

export function DocumentsPlatformClient({
  rows,
  canManage,
  prefillPrimaryType,
  prefillPrimaryId,
  hubFilterDefaults,
}: {
  rows: PlatformDocumentRow[];
  canManage: boolean;
  prefillPrimaryType?: string | null;
  prefillPrimaryId?: string | null;
  hubFilterDefaults: DocumentsHubListFilterDefaults;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const clearListFiltersHref = useMemo(() => {
    const p = new URLSearchParams();
    if (prefillPrimaryType && prefillPrimaryId) {
      p.set("prefillPrimaryType", prefillPrimaryType);
      p.set("prefillPrimaryId", prefillPrimaryId);
    }
    const s = p.toString();
    return s ? `${Routes.documentsPlatform.root}?${s}` : Routes.documentsPlatform.root;
  }, [prefillPrimaryType, prefillPrimaryId]);

  const entityTypeLabel = (code: PlatformDocumentRow["primary_entity_type"]) =>
    t(`documentsPlatform.entityTypes.${code}` as "documentsPlatform.entityTypes.invoice");

  return (
    <div className="space-y-8">
      {message && (
        <p className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          {message}
        </p>
      )}

      {prefillPrimaryType && prefillPrimaryId && (
        <p className="rounded-lg border border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)]/80 px-3 py-2 text-xs text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)]">
          {t("documentsPlatform.hubPrefillBanner")}
        </p>
      )}

      <form
        method="get"
        action={Routes.documentsPlatform.root}
        role="search"
        aria-labelledby="documents-hub-filter-heading"
        className="space-y-3 rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4"
      >
        {prefillPrimaryType && prefillPrimaryId ? (
          <>
            <input type="hidden" name="prefillPrimaryType" value={prefillPrimaryType} />
            <input type="hidden" name="prefillPrimaryId" value={prefillPrimaryId} />
          </>
        ) : null}
        <h2
          id="documents-hub-filter-heading"
          className="text-sm font-semibold text-[var(--shell-text-primary)]"
        >
          {t("documentsPlatform.hubFilterSectionTitle")}
        </h2>
        <p id="documents-hub-filter-date-hint" className="text-xs text-[var(--shell-text-secondary)]">
          {t("documentsPlatform.hubFilterDateHint")}
        </p>
        <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
          <div className="min-w-0 md:flex-1">
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("documentsPlatform.hubFilterQueryLabel")}
            </label>
            <Input
              name={DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.queryText}
              type="search"
              defaultValue={hubFilterDefaults.q}
              placeholder={t("documentsPlatform.hubFilterQueryPlaceholder")} className="mt-1 w-full max-w-md"
              autoComplete="off"
             />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("documentsPlatform.hubFilterPrimaryLabel")}
            </label>
            <NativeSelect
              name={DOCUMENTS_HUB_LIST_FILTER_QUERY_KEYS.primaryEntityType}
              defaultValue={hubFilterDefaults.pet}
              className="mt-1"
            >
              <option value="">{t("documentsPlatform.hubFilterPrimaryAll")}</option>
              {DOCUMENTS_HUB_PRIMARY_ENTITY_TYPES.map((code) => (
                <option key={code} value={code}>
                  {entityTypeLabel(code)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("documentsPlatform.hubFilterDateFromLabel")}
            </label>
            <DatePicker className="mt-1" defaultValue={hubFilterDefaults.date_from} />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("documentsPlatform.hubFilterDateToLabel")}
            </label>
            <DatePicker className="mt-1" defaultValue={hubFilterDefaults.date_to} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" type="submit">
              {t("documentsPlatform.hubFilterSubmit")}
            </Button>
            <Link
              href={clearListFiltersHref}
              className="inline-flex items-center rounded-lg border border-input px-3 py-1.5 text-sm"
            >
              {t("documentsPlatform.hubFilterClear")}
            </Link>
          </div>
        </div>
      </form>

      {canManage && (
        <form
          className="space-y-3 rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4"
          action={async (fd) => {
            setPending(true);
            setMessage(null);
            const r = await createPlatformDocumentWithUpload(fd);
            setPending(false);
            if (!r.ok) {
              const map: Record<string, string> = {
                auth: "documentsPlatform.uploadError.auth",
                forbidden: "documentsPlatform.uploadError.forbidden",
                no_tenant: "documentsPlatform.uploadError.no_tenant",
                module_disabled: "documentsPlatform.uploadError.module_disabled",
                title_required: "documentsPlatform.uploadError.title_required",
                file_required: "documentsPlatform.uploadError.file_required",
                file_too_large: "documentsPlatform.uploadError.file_too_large",
                invalid_type: "documentsPlatform.uploadError.invalid_type",
              };
              setMessage(t(map[r.error] ?? "documentsPlatform.uploadError.generic"));
            }
            else {
              setMessage(t("documentsPlatform.uploadOk"));
              router.refresh();
            }
          }}
        >
          <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">
            {t("documentsPlatform.uploadSectionTitle")}
          </h2>
          {prefillPrimaryType && prefillPrimaryId && (
            <>
              <input type="hidden" name="primary_entity_type" value={prefillPrimaryType} />
              <input type="hidden" name="primary_entity_id" value={prefillPrimaryId} />
            </>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("documentsPlatform.fieldTitle")}
            </label>
            <Input
              name="title"
              required className="mt-1 w-full max-w-md"
             />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
              {t("documentsPlatform.fieldFile")}
            </label>
            <input name="file" type="file" required className="mt-1 block text-sm" />
          </div>
          <Button type="submit" variant="outline" disabled={pending} size="sm">
            {t("documentsPlatform.submitUpload")}
          </Button>
        </form>
      )}

      <ListBrowsePageFrame>
        <ListBrowsePageHeader
          title={t("documentsPlatform.listTitle")}
          showSearch={false}
          searchValue=""
          onSearchChange={() => {}}
          grow={false}
        />
        <ListBrowseTableSlot>
          <DocumentsPlatformBrowseTable
            rows={rows}
            emptyMessage={t("documentsPlatform.empty")}
            canManage={canManage}
            pending={pending}
            onPendingChange={setPending}
            onMessage={setMessage}
            entityTypeLabel={entityTypeLabel}
          />
        </ListBrowseTableSlot>
        <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
          {rows.length}
        </div>
      </ListBrowsePageFrame>
    </div>
  );
}
