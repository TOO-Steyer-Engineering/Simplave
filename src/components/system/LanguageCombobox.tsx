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

/**
 * Sprach-Combobox — durchsuchbar, gespeist aus allen im System hinterlegten
 * Sprachen (core.languages, per Prop uebergeben). Optik analog zur
 * CurrencyCombobox/CountryCombobox.
 */

export type LanguageOption = { code: string; name: string };

type LanguageComboboxProps = {
  value: string;
  onChange: (next: string) => void;
  options: LanguageOption[];
  id?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
};

export function LanguageCombobox({
  value,
  onChange,
  options,
  id,
  ariaLabel,
  disabled,
  className,
  placeholder,
}: LanguageComboboxProps) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);

  const current = React.useMemo(
    () => options.find((o) => o.code.toLowerCase() === value.toLowerCase()) ?? null,
    [options, value],
  );

  return (
    <div className={cn("relative", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-label={ariaLabel ?? t("languagePicker.ariaLabel")}
          render={
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className={cn(
                "h-8 w-full justify-between px-2.5 font-normal dark:bg-input/30",
                !current && "text-muted-foreground",
              )}
            />
          }
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            {current ? (
              <>
                <span className="truncate">{current.name}</span>
                <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {current.code}
                </span>
              </>
            ) : (
              <span className="truncate">{placeholder ?? t("languagePicker.placeholder")}</span>
            )}
          </span>
          <ChevronDownIcon className="size-4 shrink-0 opacity-50" aria-hidden />
        </PopoverTrigger>
        <PopoverContent className="z-[1100] w-[var(--anchor-width)] p-0" align="start" sideOffset={4}>
          <Command>
            <CommandInput placeholder={t("languagePicker.searchPlaceholder")} />
            <CommandList>
              <CommandEmpty>{t("languagePicker.empty")}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.code}
                    value={`${option.name} ${option.code}`}
                    onSelect={() => {
                      onChange(option.code);
                      setOpen(false);
                    }}
                  >
                    <span className="flex-1 truncate">{option.name}</span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {option.code}
                    </span>
                    <CheckIcon
                      className={cn(
                        "ml-1 size-4",
                        current?.code === option.code ? "opacity-100" : "opacity-0",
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
