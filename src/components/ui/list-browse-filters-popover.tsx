"use client";

import type { ReactNode } from "react";
import { BrowseScopePopoverTrigger } from "@/components/ui/browse-scope-popover-trigger";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { takeListBrowseHeaderFilters } from "@/lib/ui/list-browse-header-filters";
import {
  formDialogControlClass,
  formDialogFieldStackClass,
} from "@/lib/ui/dialog-form-patterns";

export type ListBrowseFilterSelectField = {
  type?: "select";
  id: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string; count?: number }[];
  onChange: (value: string) => void;
};

export type ListBrowseFilterTextField = {
  type: "text";
  id: string;
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
};

export type ListBrowseFilterField = ListBrowseFilterSelectField | ListBrowseFilterTextField;

type Props = {
  title: string;
  intro?: string;
  filtersActive: boolean;
  fields: readonly ListBrowseFilterField[];
};

function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={formDialogFieldStackClass}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export function ListBrowseFiltersPopover({ title, intro, filtersActive, fields }: Props) {
  const visible = takeListBrowseHeaderFilters(fields);

  return (
    <Popover>
      <BrowseScopePopoverTrigger ariaLabel={title} filtersActive={filtersActive} />
      <PopoverContent
        className="w-80 max-w-[calc(100vw-2rem)]"
        align="end"
        side="bottom"
        sideOffset={8}
      >
        <PopoverHeader>
          <PopoverTitle>{title}</PopoverTitle>
        </PopoverHeader>
        {intro ? <p className="text-xs text-muted-foreground">{intro}</p> : null}
        <div className="grid gap-2">
          {visible.map((field) =>
            field.type === "text" ? (
              <FilterField key={field.id} label={field.label}>
                <Input
                  type="search"
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  className={formDialogControlClass}
                  placeholder={field.placeholder}
                  autoComplete="off"
                />
              </FilterField>
            ) : (
              <FilterField key={field.id} label={field.label}>
                <NativeSelect
                  value={field.value}
                  onChange={(e) => field.onChange(e.target.value)}
                  className={formDialogControlClass}
                >
                  {field.options.map((opt) => (
                    <option key={opt.value || `${field.id}-all`} value={opt.value}>
                      {opt.count != null ? `${opt.label} (${opt.count})` : opt.label}
                    </option>
                  ))}
                </NativeSelect>
              </FilterField>
            ),
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
