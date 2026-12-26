"use client";

import { useMemo, useState } from "react";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import {
  TemplatesVariablesBrowseTable,
  buildTemplatesVariablesSourceFilterOptions,
  type TemplatesVariablesBrowseColumnId,
} from "@/components/settings/templates/TemplatesVariablesBrowseTable";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useT } from "@/i18n/useT";
import {
  DOCUMENT_VARIABLE_REGISTRY,
  type DocumentVariableSource,
} from "@/lib/templates/document-template-integration";
import { useTemplatesVariablesBrowseLayout } from "@/lib/settings/use-templates-variables-browse-layout";

export function TemplatesVariablesClient() {
  const t = useT();
  const [sourceFilter, setSourceFilter] = useState<DocumentVariableSource | "">("");

  const tableLayout = useTemplatesVariablesBrowseLayout();

  const sourceFilterOptions = useMemo(() => buildTemplatesVariablesSourceFilterOptions(t), [t]);

  const filtered = useMemo(() => {
    if (!sourceFilter) return DOCUMENT_VARIABLE_REGISTRY;
    return DOCUMENT_VARIABLE_REGISTRY.filter((v) => v.source === sourceFilter);
  }, [sourceFilter]);

  const browseFiltersActive = Boolean(sourceFilter);

  function resetBrowseFilters() {
    setSourceFilter("");
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("templates.variables.title")}
        description={t("templates.variables.description")}
        searchValue=""
        onSearchChange={() => {}}
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={tableLayout.toggleableColumns}
            visibility={tableLayout.visibility}
            onVisibilityChange={(id, visible) =>
              tableLayout.setColumnVisible(id as TemplatesVariablesBrowseColumnId, visible)
            }
          />
        }
      />

      <ListBrowseTableSlot>
        <TemplatesVariablesBrowseTable
          variables={filtered}
          emptyMessage={t("common.noResults")}
          layout={tableLayout}
          sourceFilter={sourceFilter}
          sourceFilterOptions={sourceFilterOptions}
          onSourceFilterChange={(value) =>
            setSourceFilter(value as DocumentVariableSource | "")
          }
        />
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} {t("templates.variables.title")}
      </div>
    </ListBrowsePageFrame>
  );
}
