"use client";

import * as React from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { COUNTRY_CODES, type CountryCode } from "@/lib/i18n/country-codes";
import { CountryFlagIcon } from "@/components/system/CountryFlagIcon";

type CountryEntry = {
  code: CountryCode;
  name: string;
  searchKey: string;
};

function normalize(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

type CountryComboboxProps = {
  value: string;
  onChange: (next: string) => void;
  name?: string;
  id?: string;
  ariaLabel?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  /** Leeren Eintrag anbieten (z. B. Steuerdomizil optional). */
  allowEmpty?: boolean;
  /** Zusätzliche Klassen für den Trigger-Button (z. B. formFieldTriggerClassName). */
  triggerClassName?: string;
};

export function CountryCombobox({
  value,
  onChange,
  name,
  id,
  ariaLabel,
  invalid,
  disabled,
  className,
  placeholder,
  allowEmpty = false,
  triggerClassName,
}: CountryComboboxProps) {
  const { locale, t } = useI18n();
  const [open, setOpen] = React.useState(false);

  const allCountries = React.useMemo<CountryEntry[]>(() => {
    let displayNames: Intl.DisplayNames | null = null;
    try {
      displayNames = new Intl.DisplayNames([locale, "en"], { type: "region" });
    } catch {
      try {
        displayNames = new Intl.DisplayNames(["en"], { type: "region" });
      } catch {
        displayNames = null;
      }
    }

    let englishNames: Intl.DisplayNames | null = null;
    try {
      englishNames = new Intl.DisplayNames(["en"], { type: "region" });
    } catch {
      englishNames = null;
    }

    const entries: CountryEntry[] = COUNTRY_CODES.map((code) => {
      const localized = displayNames?.of(code) ?? code;
      const name = localized && localized !== code ? localized : code;
      const english = englishNames?.of(code) ?? "";
      // Die Suche vergleicht mit dem Eingetippten: Name mit und ohne Umlaute („Österreich“ und
      // „osterreich“), englischer Name („Austria“) und Code („AT“).
      return {
        code,
        name,
        searchKey: [name.toLowerCase(), normalize(name), english.toLowerCase(), code.toLowerCase()]
          .filter(Boolean)
          .join(" "),
      };
    });

    entries.sort((a, b) => a.name.localeCompare(b.name, locale, { sensitivity: "base" }));
    return entries;
  }, [locale]);

  const currentEntry = React.useMemo(() => {
    if (!value) return null;
    return allCountries.find((c) => c.code === value.toUpperCase()) ?? null;
  }, [value, allCountries]);

  const buttonLabel = currentEntry
    ? `${currentEntry.name} (${currentEntry.code})`
    : (placeholder ?? t("countryPicker.placeholder"));

  return (
    <div className={cn("relative", className)}>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-label={ariaLabel ?? t("countryPicker.ariaLabel")}
          render={
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className={cn(
                "h-8 w-full justify-between border-[color:var(--shell-border-strong)] px-2.5 font-normal dark:bg-input/30",
                !currentEntry && "text-muted-foreground",
                invalid && "border-destructive ring-3 ring-destructive/20",
                triggerClassName,
              )}
            />
          }
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            {currentEntry ? (
              <>
                <CountryFlagIcon code={currentEntry.code} title={currentEntry.name} />
                <span className="truncate">{currentEntry.name}</span>
                <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {currentEntry.code}
                </span>
              </>
            ) : (
              <span className="truncate">{buttonLabel}</span>
            )}
          </span>
          <ChevronDownIcon className="size-4 shrink-0 opacity-50" aria-hidden />
        </PopoverTrigger>
        <PopoverContent
          className="z-[1100] w-[var(--anchor-width)] p-0"
          align="start"
          sideOffset={4}
        >
          <Command>
            <CommandInput placeholder={t("countryPicker.searchPlaceholder")} />
            <CommandList>
              <CommandEmpty>{t("countryPicker.empty")}</CommandEmpty>
              <CommandGroup>
                {allowEmpty ? (
                  <CommandItem
                    value="__empty__"
                    onSelect={() => {
                      onChange("");
                      setOpen(false);
                    }}
                  >
                    <span className="flex-1 truncate text-muted-foreground">
                      {t("common.selectPlaceholder")}
                    </span>
                    <CheckIcon
                      className={cn("ml-1 size-4", !value ? "opacity-100" : "opacity-0")}
                    />
                  </CommandItem>
                ) : null}
                {allCountries.map((entry) => (
                  <CommandItem
                    key={entry.code}
                    value={entry.searchKey}
                    onSelect={() => {
                      onChange(entry.code);
                      setOpen(false);
                    }}
                  >
                    <CountryFlagIcon code={entry.code} title={entry.name} />
                    <span className="flex-1 truncate">{entry.name}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {entry.code}
                    </span>
                    <CheckIcon
                      className={cn(
                        "ml-1 size-4",
                        entry.code === currentEntry?.code ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
