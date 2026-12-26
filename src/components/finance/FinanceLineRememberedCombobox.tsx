"use client";

import { Bookmark, BookmarkCheck, CheckIcon, ChevronDownIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { useT } from "@/i18n/useT";
import {
  catalogContainsLabel,
  mergeCatalogLabels,
  normalizeCatalogLabel,
  type LineCatalogKind,
} from "@/lib/finance/finance-line-catalog";
import { cn } from "@/lib/utils";

type Props = {
  kind: LineCatalogKind;
  value: string;
  options: string[];
  onChange: (next: string) => void;
  onCommit?: (next: string) => void;
  onRemember?: (label: string) => void;
  onForget?: (label: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

export function FinanceLineRememberedCombobox({
  kind,
  value,
  options,
  onChange,
  onCommit,
  onRemember,
  onForget,
  disabled,
  placeholder,
}: Props) {
  const t = useT();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const labels = useMemo(() => mergeCatalogLabels(options, ""), [options]);
  const query = normalizeCatalogLabel(value);
  const filtered = useMemo(() => {
    const needle = query.toLowerCase();
    if (!needle) return labels;
    return labels.filter((label) => label.toLowerCase().includes(needle));
  }, [labels, query]);
  const remembered = catalogContainsLabel(options, value);
  const canRememberTyped = Boolean(query) && !remembered;

  function commitAndClose(next: string) {
    onChange(next);
    setOpen(false);
    onCommit?.(next);
  }

  function handleOpenChange(next: boolean, details?: { reason?: string }) {
    // Free-text input sits outside the popup; Base UI reports that as "focus-out".
    // Keep suggestions open while the input (or its anchor) still owns focus.
    if (!next && details?.reason === "focus-out") {
      const active = document.activeElement;
      if (active && anchorRef.current?.contains(active)) return;
    }
    setOpen(next);
    if (!next) onCommit?.(value);
  }

  return (
    <div className="flex min-w-0 items-center gap-1">
      <Popover open={open} onOpenChange={handleOpenChange} modal={false}>
        <div ref={anchorRef} className="relative min-w-0 flex-1">
          <Input
            value={value}
            disabled={disabled}
            placeholder={placeholder}
            onChange={(event) => {
              onChange(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            className="pr-8"
          />
          <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 opacity-50" />
        </div>
        <PopoverContent
          anchor={anchorRef}
          initialFocus={false}
          finalFocus={false}
          className="w-[var(--anchor-width,16rem)] max-h-64 overflow-hidden p-0"
          align="start"
          sideOffset={4}
          positionerClassName="z-[1200]"
        >
          <Command shouldFilter={false}>
            <CommandList className="max-h-56">
              <CommandEmpty>
                {kind === "unit"
                  ? t("financeOffers.noSavedUnits")
                  : kind === "subject"
                    ? t("finance.common.noSavedSubjects")
                    : t("financeOffers.noSavedDescriptions")}
              </CommandEmpty>
              <CommandGroup>
                {filtered.map((label) => (
                  <CommandItem
                    key={label}
                    value={label}
                    onMouseDown={(event) => event.preventDefault()}
                    onSelect={() => commitAndClose(label)}
                  >
                    <CheckIcon className={cn("mr-2 size-4", value === label ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                  </CommandItem>
                ))}
                {kind === "unit" && canRememberTyped ? (
                  <CommandItem
                    value={`__remember__${query}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onSelect={() => {
                      onRemember?.(query);
                      commitAndClose(query);
                    }}
                  >
                    {t("financeOffers.rememberUnit", { name: query })}
                  </CommandItem>
                ) : null}
                {(kind === "description" || kind === "subject") && canRememberTyped ? (
                  <CommandItem
                    value={`__remember__${query}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onSelect={() => {
                      onRemember?.(query);
                      commitAndClose(query);
                    }}
                  >
                    {kind === "subject"
                      ? t("finance.common.rememberSubject", { name: query })
                      : t("financeOffers.rememberDescription", { name: query })}
                  </CommandItem>
                ) : null}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {kind === "description" || kind === "subject" ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          disabled={disabled || !query}
          aria-pressed={remembered}
          aria-label={
            kind === "subject"
              ? remembered
                ? t("finance.common.forgetSubject")
                : t("finance.common.rememberSubjectToggle")
              : remembered
                ? t("financeOffers.forgetDescription")
                : t("financeOffers.rememberDescriptionToggle")
          }
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (remembered) onForget?.(query);
            else onRemember?.(query);
          }}
        >
          {remembered ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
        </Button>
      ) : null}
    </div>
  );
}
