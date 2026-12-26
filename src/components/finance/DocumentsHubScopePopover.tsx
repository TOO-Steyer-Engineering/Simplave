"use client";

import type { ReactNode } from "react";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import type { DocumentsHubSectionKey } from "@/lib/finance/documents-hub-table-rows";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

type SelectOption = { value: string; label: string };

type Props = {
  filtersActive: boolean;
  sectionFilter: DocumentsHubSectionKey | "";
  sectionFilterOptions: readonly SelectOption[];
  onSectionFilterChange: (value: DocumentsHubSectionKey | "") => void;
};

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={formDialogFieldStackClass}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function DocumentsHubScopePopover({
  filtersActive,
  sectionFilter,
  sectionFilterOptions,
  onSectionFilterChange,
}: Props) {
  const t = useT();
  const scopeLabel = t("finance.documentsHub.filtersTitle");

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={scopeLabel} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{scopeLabel}</PopoverTitle>
        </PopoverHeader>

        <p className="text-xs text-muted-foreground">{t("finance.documentsHub.filtersIntro")}</p>

        <FilterField label={t("finance.documentsHub.colSection")}>
          <NativeSelect
            value={sectionFilter}
            onChange={(e) => onSectionFilterChange((e.target.value || "") as DocumentsHubSectionKey | "")}
            className={formDialogControlClass}
          >
            {sectionFilterOptions.map((opt) => (
              <option key={opt.value || "all"} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </NativeSelect>
        </FilterField>

        <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
          {t("finance.documentsHub.readOnlyCalloutBody")}
        </p>
      </PopoverContent>
    </Popover>
  );
}
