"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import {
  TemplatesLibraryBrowseTable,
  type TemplatesLibraryBrowseColumnId,
} from "@/components/settings/templates/TemplatesLibraryBrowseTable";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Button } from "@/components/ui/button";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useI18n } from "@/i18n/I18nProvider";
import { mapErrorToMessage } from "@/lib/errors/mapError";
import { Routes } from "@/lib/routes";
import { useTemplatesLibraryBrowseLayout } from "@/lib/settings/use-templates-library-browse-layout";
import {
  archiveTemplate,
  createDocumentType,
  type DocumentTypeRow,
  type TemplateListItem,
} from "./actions";

type Props = {
  docTypes: DocumentTypeRow[];
  templates: TemplateListItem[];
  loadError: { ok: false; error_code: string; error?: string } | null;
};

export function TemplatesLibraryClient({
  docTypes,
  templates,
  loadError,
}: Props) {
  const { t } = useI18n();
  const router = useRouter();
  const search = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [showDocTypeForm, setShowDocTypeForm] = useState(false);
  const [docTypeCode, setDocTypeCode] = useState("");
  const [docTypeName, setDocTypeName] = useState("");
  const [docTypeSubmitting, setDocTypeSubmitting] = useState(false);
  const [docTypeError, setDocTypeError] = useState<string | null>(null);
  const [archiveId, setArchiveId] = useState<string | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  const tableLayout = useTemplatesLibraryBrowseLayout();

  const filteredTemplates = useMemo(() => {
    if (!search.trim()) return templates;
    const q = search.toLowerCase().trim();
    return templates.filter((tpl) => {
      const name = tpl.name.toLowerCase();
      const code = tpl.document_type?.code?.toLowerCase() ?? "";
      return name.includes(q) || code.includes(q);
    });
  }, [templates, search]);

  const browseFiltersActive = search.trim() !== "";

  async function handleCreateDocType(e: React.FormEvent) {
    e.preventDefault();
    setDocTypeError(null);
    if (!docTypeCode.trim() || !docTypeName.trim()) {
      setDocTypeError(mapErrorToMessage(t, { error_code: "INVALID_PARAMETERS" }));
      return;
    }
    setDocTypeSubmitting(true);
    const res = await createDocumentType({
      code: docTypeCode.trim(),
      name: docTypeName.trim(),
    });
    setDocTypeSubmitting(false);
    if (res.ok) {
      setDocTypeCode("");
      setDocTypeName("");
      setShowDocTypeForm(false);
      router.refresh();
    } else {
      setDocTypeError(mapErrorToMessage(t, res));
    }
  }

  async function handleArchive(templateId: string) {
    setArchiveError(null);
    setArchiveId(templateId);
    const res = await archiveTemplate(templateId);
    setArchiveId(null);
    if (res.ok) {
      router.refresh();
    } else {
      setArchiveError(mapErrorToMessage(t, res));
    }
  }

  if (loadError) {
    return (
      <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4 text-sm text-[var(--status-bad-fg)]">
        {mapErrorToMessage(t, loadError)}
      </div>
    );
  }

  const emptyContent = (
    <div className="space-y-2 py-4 text-center">
      <h3 className="font-medium">{t("templates.library.empty.title")}</h3>
      <p className="text-sm text-muted-foreground">
        {search.trim() ? t("common.noResults") : t("templates.library.empty.desc")}
      </p>
      {!search.trim() ? (
        <Button
          variant="default"
          size="sm"
          className="mt-2"
          nativeButton={false}
          render={<Link href={Routes.settings.templatesLibraryNew} />}
        >
          {t("templates.library.newTemplate")}
        </Button>
      ) : null}
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {docTypes.length === 0 ? (
        <div className="rounded-[5px] border bg-[var(--status-warn-bg)] p-6">
          <h3 className="font-medium text-[var(--status-warn-fg)]">
            {t("templates.docTypes.title")}
          </h3>
          <p className="mt-1 text-sm text-[var(--status-warn-fg)]">
            {t("templates.library.empty.desc")}
          </p>
          {!showDocTypeForm ? (
            <Button
              type="button"
              variant="default"
              size="sm"
              className="mt-3"
              onClick={() => setShowDocTypeForm(true)}
            >
              {t("templates.docTypes.create")}
            </Button>
          ) : (
            <form
              onSubmit={handleCreateDocType}
              className="mt-4 space-y-3 rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--shell-card-bg)] p-4"
            >
              <div>
                <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
                  {t("templates.docTypes.form.code")}
                </label>
                <input
                  type="text"
                  value={docTypeCode}
                  onChange={(e) => setDocTypeCode(e.target.value)}
                  className="mt-1 w-full rounded-[5px] border border-input px-2 py-1.5 text-sm dark:bg-gray-800"
                  placeholder={t("templates.docTypes.form.codePlaceholder")}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--shell-text-secondary)]">
                  {t("templates.docTypes.form.name")}
                </label>
                <input
                  type="text"
                  value={docTypeName}
                  onChange={(e) => setDocTypeName(e.target.value)}
                  className="mt-1 w-full rounded-[5px] border border-input px-2 py-1.5 text-sm dark:bg-gray-800"
                  placeholder={t("templates.docTypes.form.namePlaceholder")}
                />
              </div>
              {docTypeError ? (
                <p className="text-sm text-[var(--status-bad-fg)]">{docTypeError}</p>
              ) : null}
              <div className="flex gap-2">
                <Button type="submit" variant="default" size="sm" disabled={docTypeSubmitting}>
                  {docTypeSubmitting ? "…" : t("common.create")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowDocTypeForm(false);
                    setDocTypeError(null);
                  }}
                >
                  {t("common.cancel")}
                </Button>
              </div>
            </form>
          )}
        </div>
      ) : (
        <ListBrowsePageFrame>
          <ListBrowsePageHeader
            title={t("templates.library.title")}
            description={t("templates.library.subtitle")}
            searchId="templates-library-search"
            searchValue={search}
            onSearchChange={() => {}}
            searchPlaceholder={`${t("common.search")}…`}
            grow={false}
            filtersActive={browseFiltersActive}
            onResetFilters={() => clearListSearchQuery()}
            trailing={
              <BrowseHeaderPrimaryButton
                nativeButton={false}
                render={<Link href={Routes.settings.templatesLibraryNew} />}
                label={t("templates.library.newTemplate")}
                shortLabel={t("common.newShort")}
              />
            }
            toolbarEnd={
              <ListTableColumnVisibility
                columns={tableLayout.toggleableColumns}
                visibility={tableLayout.visibility}
                onVisibilityChange={(id, visible) =>
                  tableLayout.setColumnVisible(id as TemplatesLibraryBrowseColumnId, visible)
                }
              />
            }
          />

          {archiveError ? (
            <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-3 text-sm text-[var(--status-bad-fg)]">
              {archiveError}
            </div>
          ) : null}

          <ListBrowseTableSlot>
            <TemplatesLibraryBrowseTable
              templates={filteredTemplates}
              emptyContent={emptyContent}
              layout={tableLayout}
              archiveId={archiveId}
              onArchive={handleArchive}
            />
          </ListBrowseTableSlot>

          <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
            {filteredTemplates.length} {t("templates.library.title")}
          </div>
        </ListBrowsePageFrame>
      )}
    </div>
  );
}
