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
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { cn } from "@/lib/utils";
import { buildCurrencyEntries } from "@/lib/i18n/currency-codes";

type CurrencyComboboxProps = {
  value: string;
  onChange: (next: string) => void;
  name?: string;
  id?: string;
  ariaLabel?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  /** Optional leer lassen (z. B. Kunde/Lieferant Standardwährung). */
  allowEmpty?: boolean;
  /** Nur Codes aus core.currencies (FK-Sicherheit). */
  allowedCodes?: string[];
  /** Zusätzliche Klassen für den Trigger-Button (z. B. formFieldTriggerClassName). */
  triggerClassName?: string;
};

/** Tenant-Standardwährung aus Regional-Einstellungen (Fallback EUR). */
export function useDefaultCurrencyCode(): string {
  return useRegionalFormatters().settings.defaultCurrencyCode;
}

export function CurrencyCombobox({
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
  allowedCodes,
  triggerClassName,
}: CurrencyComboboxProps) {
  const { locale, t } = useI18n();
  const [open, setOpen] = React.useState(false);

  const allCurrencies = React.useMemo(() => {
    const entries = buildCurrencyEntries(locale);
    if (!allowedCodes?.length) return entries;
    const allowed = new Set(allowedCodes.map((c) => c.toUpperCase()));
    return entries.filter((entry) => allowed.has(entry.code));
  }, [locale, allowedCodes]);

  const currentEntry = React.useMemo(() => {
    if (!value) return null;
    return allCurrencies.find((entry) => entry.code === value.toUpperCase()) ?? null;
  }, [value, allCurrencies]);

  const buttonLabel = currentEntry
    ? `${currentEntry.name} (${currentEntry.code})`
    : (placeholder ?? t("currencyPicker.placeholder"));

  return (
    <div className={cn("relative", className)}>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-label={ariaLabel ?? t("currencyPicker.ariaLabel")}
          render={
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className={cn(
                "h-8 w-full justify-between px-2.5 font-normal dark:bg-input/30",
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
                {currentEntry.symbol ? (
                  <span
                    className="flex size-5 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-xs font-semibold tabular-nums"
                    aria-hidden
                  >
                    {currentEntry.symbol}
                  </span>
                ) : null}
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
            <CommandInput placeholder={t("currencyPicker.searchPlaceholder")} />
            <CommandList>
              <CommandEmpty>{t("currencyPicker.empty")}</CommandEmpty>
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
                    <CheckIcon className={cn("ml-1 size-4", !value ? "opacity-100" : "opacity-0")} />
                  </CommandItem>
                ) : null}
                {allCurrencies.map((entry) => (
                  <CommandItem
                    key={entry.code}
                    value={entry.searchKey}
                    onSelect={() => {
                      onChange(entry.code);
                      setOpen(false);
                    }}
                  >
                    {entry.symbol ? (
                      <span
                        className="flex size-5 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-[10px] font-semibold tabular-nums"
                        aria-hidden
                      >
                        {entry.symbol}
                      </span>
                    ) : (
                      <span
                        className="flex size-5 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-[9px] font-semibold uppercase text-muted-foreground"
                        aria-hidden
                      >
                        {entry.code.slice(0, 1)}
                      </span>
                    )}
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

type CurrencyFormFieldProps = {
  name: string;
  defaultValue?: string;
  id?: string;
  className?: string;
  ariaLabel?: string;
  allowEmpty?: boolean;
};

/** Für Server-Actions / native `<form>`: Hidden-Input + Combobox mit initialem Wert. */
export function CurrencyFormField({
  name,
  defaultValue,
  id,
  className,
  ariaLabel,
  allowEmpty = false,
}: CurrencyFormFieldProps) {
  const tenantDefault = useDefaultCurrencyCode();
  const resolvedDefault = defaultValue ?? tenantDefault;
  const [value, setValue] = React.useState(resolvedDefault);

  return (
    <CurrencyCombobox
      name={name}
      id={id}
      value={value}
      onChange={setValue}
      className={className}
      ariaLabel={ariaLabel}
      allowEmpty={allowEmpty}
    />
  );
}
