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
import type { InventoryArticleRow } from "@/lib/inventory/inventory-types";
import { formDialogControlClass } from "@/lib/ui/dialog-form-patterns";
import { cn } from "@/lib/utils";

type Props = {
  value: string;
  onChange: (id: string) => void;
  articles: InventoryArticleRow[];
  id?: string;
  required?: boolean;
  disabled?: boolean;
  name?: string;
  className?: string;
};

function normalize(input: string): string {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

export function InventoryArticleSelectCombobox({
  value,
  onChange,
  articles,
  id,
  required,
  disabled,
  name,
  className,
}: Props) {
  const t = useT();
  const [open, setOpen] = React.useState(false);

  const options = React.useMemo(
    () =>
      [...articles]
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
        .map((a) => ({
          id: a.id,
          label: `${a.article_number} — ${a.name}`,
          searchKey: normalize(`${a.article_number} ${a.name} ${a.barcode ?? ""}`),
          barcode: a.barcode,
        })),
    [articles],
  );

  const selected = options.find((o) => o.id === value) ?? null;

  return (
    <>
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-label={t("inventory.selectArticle")}
          render={
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className={cn(formDialogControlClass, "h-8 justify-between px-2.5 font-normal", className)}
            >
              <span className="truncate">{selected?.label ?? t("inventory.selectArticle")}</span>
              <ChevronDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
            </Button>
          }
        />
        <PopoverContent className="w-[var(--anchor-width)] p-0" align="start">
          <Command>
            <CommandInput placeholder={t("inventory.barcodeSearchPlaceholder")} />
            <CommandList>
              <CommandEmpty>{t("inventory.noArticles")}</CommandEmpty>
              <CommandGroup>
                {options.map((option) => (
                  <CommandItem
                    key={option.id}
                    value={option.searchKey}
                    keywords={[option.barcode ?? ""]}
                    onSelect={() => {
                      onChange(option.id);
                      setOpen(false);
                    }}
                  >
                    <CheckIcon
                      className={cn("mr-2 size-4", value === option.id ? "opacity-100" : "opacity-0")}
                    />
                    <span className="flex flex-col">
                      <span>{option.label}</span>
                      {option.barcode ? (
                        <span className="font-mono text-xs text-muted-foreground">{option.barcode}</span>
                      ) : null}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </>
  );
}
