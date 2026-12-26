"use client";

import * as React from "react";
import { CheckIcon, ChevronDownIcon, PlusIcon } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { formFieldTriggerClassName } from "@/components/ui/form-field-styles";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { buildSequencePreview } from "@/lib/sequences/preview";
import {
  SEQUENCE_PREFIX_SAMPLE,
  type SequencePrefixOptionGroup,
} from "@/lib/sequences/prefix-suggestions";
import { cn } from "@/lib/utils";

type SequencePrefixComboboxProps = {
  id?: string;
  label: string;
  prefix: string;
  includeYear: boolean;
  onPrefixChange: (next: string) => void;
  onIncludeYearChange: (next: boolean) => void;
  groups: SequencePrefixOptionGroup[];
  /** Was ohne Auswahl gespeichert wird (Preset des Belegtyps), für die Vorschau. */
  sampleSequence?: { prefix: string; padding: number };
  disabled?: boolean;
  className?: string;
};

function normalizeSearch(input: string): string {
  return input.trim().toLowerCase();
}

export function SequencePrefixCombobox({
  id,
  label,
  prefix,
  includeYear,
  onPrefixChange,
  onIncludeYearChange,
  groups,
  sampleSequence,
  disabled,
  className,
}: SequencePrefixComboboxProps) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");

  const resolveTerm = React.useCallback(
    (termKey: string) => {
      const translated = t(termKey);
      return translated === termKey ? termKey.split(".").pop() ?? termKey : translated;
    },
    [t],
  );

  const listedGroups = React.useMemo(
    () =>
      groups.map((group) => ({
        ...group,
        options: group.options.map((option) => ({
          ...option,
          label: resolveTerm(option.termKey),
          searchKey: normalizeSearch(`${option.prefix} ${resolveTerm(option.termKey)}`),
        })),
      })),
    [groups, resolveTerm],
  );

  const allOptions = React.useMemo(
    () => listedGroups.flatMap((group) => group.options),
    [listedGroups],
  );

  const selected = allOptions.find((option) => option.prefix === prefix) ?? null;
  const normalizedSearch = normalizeSearch(search);
  const exactPrefixMatch = allOptions.some(
    (option) => normalizeSearch(option.prefix) === normalizedSearch,
  );
  const showCustom =
    normalizedSearch.length > 0 && !exactPrefixMatch && search.trim() !== prefix.trim();

  const filteredGroups = listedGroups
    .map((group) => ({
      ...group,
      options: group.options.filter(
        (option) =>
          !normalizedSearch ||
          option.searchKey.includes(normalizedSearch) ||
          option.prefix.toLowerCase().includes(search.toLowerCase()),
      ),
    }))
    .filter((group) => group.options.length > 0);

  const effectivePrefix = prefix.trim();
  const preview = buildSequencePreview({
    format_prefix: effectivePrefix || sampleSequence?.prefix || SEQUENCE_PREFIX_SAMPLE,
    format_infix: includeYear ? "{YYYY}-" : "",
    padding: sampleSequence?.padding ?? 5,
    next_value: 1,
    year: null,
  });

  const yearCheckboxId = id ? `${id}-year` : undefined;
  const buttonLabel = selected
    ? `${selected.prefix} — ${selected.label}`
    : effectivePrefix
      ? effectivePrefix
      : t("firstRun.sequencePrefixPlaceholder");

  function selectPrefix(next: string) {
    onPrefixChange(next);
    setOpen(false);
    setSearch("");
  }

  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-label={label}
          render={
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className={cn(
                formFieldTriggerClassName,
                "justify-between",
                !effectivePrefix && !selected && "text-muted-foreground",
              )}
            >
              <span className="truncate font-mono text-xs">{buttonLabel}</span>
              <ChevronDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
            </Button>
          }
        />
        <PopoverContent className="w-[var(--anchor-width)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput
              placeholder={t("firstRun.sequencePrefixSearch")}
              value={search}
              onValueChange={setSearch}
            />
            <CommandList>
              {filteredGroups.length === 0 && !showCustom ? (
                <CommandEmpty>{t("firstRun.sequencePrefixNoResults")}</CommandEmpty>
              ) : null}

              {filteredGroups.map((group, index) => (
                <React.Fragment key={group.regionId}>
                  {index > 0 ? <CommandSeparator /> : null}
                  <CommandGroup heading={t(group.labelKey)}>
                    {group.options.map((option) => (
                      <CommandItem
                        key={`${group.regionId}-${option.prefix}`}
                        value={option.prefix}
                        onSelect={() => selectPrefix(option.prefix)}
                      >
                        <CheckIcon
                          className={cn(
                            "mr-2 size-4",
                            prefix === option.prefix ? "opacity-100" : "opacity-0",
                          )}
                        />
                        <span className="font-mono text-xs">{option.prefix}</span>
                        <span className="ml-2 truncate text-muted-foreground">{option.label}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </React.Fragment>
              ))}

              {showCustom ? (
                <>
                  {filteredGroups.length > 0 ? <CommandSeparator /> : null}
                  <CommandGroup>
                    <CommandItem
                      value={`__custom__${search}`}
                      onSelect={() => selectPrefix(search.trim())}
                      className="text-company-primary"
                    >
                      <PlusIcon className="mr-2 size-4" />
                      {t("firstRun.sequencePrefixCustom", { prefix: search.trim() })}
                    </CommandItem>
                  </CommandGroup>
                </>
              ) : null}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      <Input
        value={prefix}
        disabled={disabled}
        placeholder={t("firstRun.sequencePrefixFreeText")}
        onChange={(event) => onPrefixChange(event.target.value)}
      />

      <div className="space-y-1.5">
        <div className="flex items-start gap-2">
          <Checkbox
            id={yearCheckboxId}
            checked={includeYear}
            disabled={disabled}
            onCheckedChange={(checked) => onIncludeYearChange(checked === true)}
          />
          <Label htmlFor={yearCheckboxId} className="text-xs font-normal leading-snug">
            {t("firstRun.sequenceIncludeYear")}
          </Label>
        </div>
        <p className="pl-6 text-xs text-muted-foreground">
          {effectivePrefix
            ? t("firstRun.sequencePreview", { example: preview })
            : t("firstRun.sequencePreviewSample", { example: preview })}
        </p>
      </div>
    </div>
  );
}
