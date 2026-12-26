"use client";

import * as React from "react";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { PartyOption } from "@/components/finance/PartnerContactFormDialog";

function normalize(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

type PartySelectComboboxProps = {
  value: string;
  onChange: (next: string) => void;
  options: PartyOption[];
  id?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
};

export function PartySelectCombobox({
  value,
  onChange,
  options,
  id,
  disabled,
  className,
  placeholder,
}: PartySelectComboboxProps) {
  const t = useT();
  const [open, setOpen] = React.useState(false);

  const sortedOptions = React.useMemo(
    () =>
      [...options]
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
        .map((option) => ({
          ...option,
          searchKey: normalize(option.name),
        })),
    [options],
  );

  const selected = React.useMemo(
    () => sortedOptions.find((option) => option.id === value) ?? null,
    [sortedOptions, value],
  );

  const buttonLabel = selected?.name ?? placeholder ?? t("financeContacts.selectParty");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        disabled={disabled}
        aria-label={t("financeContacts.selectParty")}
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
        <ChevronDownIcon className="size-4 shrink-0 opacity-50" aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        className="z-[1100] w-[var(--anchor-width)] p-0"
        align="start"
        sideOffset={4}
      >
        <Command>
          <CommandInput placeholder={t("financeContacts.searchParty")} />
          <CommandList>
            <CommandEmpty>{t("financeContacts.noPartyMatch")}</CommandEmpty>
            <CommandGroup>
              {sortedOptions.map((option) => (
                <CommandItem
                  key={option.id}
                  value={option.searchKey}
                  onSelect={() => {
                    onChange(option.id);
                    setOpen(false);
                  }}
                >
                  <span className="flex-1 truncate">{option.name}</span>
                  <CheckIcon
                    className={cn(
                      "ml-1 size-4 shrink-0",
                      option.id === value ? "opacity-100" : "opacity-0",
                    )}
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
