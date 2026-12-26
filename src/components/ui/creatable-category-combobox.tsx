"use client";

import * as React from "react";
import { CheckIcon, ChevronDownIcon, PlusIcon } from "lucide-react";
import { useT } from "@/i18n/useT";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { BrowseMobileToolsNestingPause } from "@/components/ui/browse-mobile-tools-menu-context";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type CategoryOption = {
  id: string;
  label: string;
  code?: string;
};

function normalize(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

type CreatableCategoryComboboxProps = {
  value: string;
  onChange: (next: string) => void;
  options: CategoryOption[];
  onCreate?: (name: string) => Promise<CategoryOption | null>;
  id?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyLabel?: string;
  creating?: boolean;
};

export function CreatableCategoryCombobox({
  value,
  onChange,
  options,
  onCreate,
  id,
  disabled,
  className,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  creating = false,
}: CreatableCategoryComboboxProps) {
  const t = useT();
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [localOptions, setLocalOptions] = React.useState(options);
  const [pendingCreate, setPendingCreate] = React.useState(false);

  React.useEffect(() => {
    setLocalOptions(options);
  }, [options]);

  const sortedOptions = React.useMemo(
    () =>
      [...localOptions]
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }))
        .map((option) => ({
          ...option,
          searchKey: normalize(option.label),
        })),
    [localOptions],
  );

  const selected = React.useMemo(
    () => sortedOptions.find((option) => option.id === value) ?? null,
    [sortedOptions, value],
  );

  const normalizedSearch = normalize(search);
  const exactMatch = sortedOptions.some((o) => o.searchKey === normalizedSearch);
  const showCreate =
    onCreate &&
    normalizedSearch.length > 0 &&
    !exactMatch &&
    !pendingCreate &&
    !creating;

  const buttonLabel = selected?.label ?? placeholder ?? t("creatableCategory.placeholder");

  async function handleCreate() {
    if (!onCreate || !normalizedSearch) return;
    setPendingCreate(true);
    try {
      const created = await onCreate(search.trim());
      if (created) {
        setLocalOptions((prev) => [...prev, created]);
        onChange(created.id);
        setOpen(false);
        setSearch("");
      }
    } finally {
      setPendingCreate(false);
    }
  }

  return (
    <BrowseMobileToolsNestingPause>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-label={placeholder ?? t("creatableCategory.placeholder")}
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "h-8 w-full justify-between px-2.5 font-normal dark:bg-input/30",
              !selected && "text-muted-foreground",
              className,
            )}
          />
        }
      >
        <span className="truncate">{buttonLabel}</span>
        <ChevronDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent
        className="w-[var(--anchor-width)] max-h-64 overflow-hidden p-0"
        align="start"
        sideOffset={4}
        positionerClassName="z-[1200]"
      >
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={searchPlaceholder ?? t("creatableCategory.searchPlaceholder")}
            value={search}
            onValueChange={setSearch}
          />
          <CommandList className="max-h-56">
            <CommandEmpty>{emptyLabel ?? t("creatableCategory.noResults")}</CommandEmpty>
            <CommandGroup>
              {sortedOptions
                .filter(
                  (o) =>
                    !normalizedSearch ||
                    o.searchKey.includes(normalizedSearch) ||
                    o.label.toLowerCase().includes(search.toLowerCase()),
                )
                .map((option) => (
                  <CommandItem
                    key={option.id}
                    value={option.id}
                    onSelect={() => {
                      onChange(option.id);
                      setOpen(false);
                      setSearch("");
                    }}
                  >
                    <CheckIcon
                      className={cn("mr-2 size-4", value === option.id ? "opacity-100" : "opacity-0")}
                    />
                    {option.code ? `${option.code} – ${option.label}` : option.label}
                  </CommandItem>
                ))}
              {showCreate && (
                <CommandItem
                  value={`__create__${search}`}
                  onSelect={() => void handleCreate()}
                  className="text-company-primary"
                >
                  <PlusIcon className="mr-2 size-4" />
                  {t("creatableCategory.createLabel", { name: search.trim() })}
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
    </BrowseMobileToolsNestingPause>
  );
}
