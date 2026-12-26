"use client";

import { useRef, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export const LINK_PICKER_FIELD_CLASS =
  "box-border h-9 min-h-9 w-full min-w-0 shrink-0 appearance-none rounded-lg border border-[var(--shell-border-subtle)] bg-transparent px-2.5 py-1 text-sm leading-5 text-[var(--shell-text-primary)] outline-none placeholder:text-[var(--shell-text-muted)] [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden [&::-webkit-search-results-button]:hidden [&::-webkit-search-results-decoration]:hidden";

export const LINK_PICKER_CONTENT_CLASS =
  "w-96 max-w-[min(24rem,calc(100vw-1.5rem))] gap-2 rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-main-bg)] p-2 text-[var(--shell-text-primary)] shadow-md ring-0";

/** Shell-Erstellen: Anker in der Mitte statt am versteckten Trigger oben links. */
export const LINK_PICKER_SHELL_ANCHOR_CLASS =
  "pointer-events-none fixed left-1/2 top-[calc(50%-calc(var(--mobile-chrome-dock-height,0px)/2))] z-0 h-0 w-0 -translate-x-1/2 -translate-y-1/2";

export type LinkPickerOption = { value: string; label: string };
export type LinkPickerResult = { id: string; label: string; secondary?: string | null };

export function LinkPickerPopover({
  open,
  onOpenChange,
  triggerLabel,
  triggerDisabled,
  typeAriaLabel,
  typeValue,
  onTypeChange,
  typeOptions,
  query,
  onQueryChange,
  searchPlaceholder,
  results,
  onSelectResult,
  emptyLabel,
  footer,
  filterAriaLabel,
  filterValue,
  onFilterChange,
  filterOptions,
  triggerSize = "xs",
  hideTypeSelect = false,
  hideSearch = false,
  hideResults = false,
  extraHeader,
  extraBody,
  contentClassName,
  align = "start",
  hideTrigger = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerLabel: string;
  triggerDisabled?: boolean;
  typeAriaLabel: string;
  typeValue: string;
  onTypeChange: (value: string) => void;
  typeOptions: LinkPickerOption[];
  query: string;
  onQueryChange: (value: string) => void;
  searchPlaceholder: string;
  results: LinkPickerResult[];
  onSelectResult: (id: string) => void;
  emptyLabel: string;
  footer?: ReactNode;
  filterAriaLabel?: string;
  filterValue?: string;
  onFilterChange?: (value: string) => void;
  filterOptions?: LinkPickerOption[];
  triggerSize?: "xs" | "sm" | "default";
  hideTypeSelect?: boolean;
  hideSearch?: boolean;
  hideResults?: boolean;
  extraHeader?: ReactNode;
  extraBody?: ReactNode;
  contentClassName?: string;
  align?: "start" | "center" | "end";
  /** Keep the popover anchor without a visible + button (opened from Erstellen). */
  hideTrigger?: boolean;
}) {
  const shellAnchorRef = useRef<HTMLDivElement>(null);

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {hideTrigger ? (
        <div ref={shellAnchorRef} className={LINK_PICKER_SHELL_ANCHOR_CLASS} aria-hidden />
      ) : null}
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size={triggerSize === "default" ? "default" : "sm"}
            className={
              hideTrigger
                ? "sr-only"
                : triggerSize === "xs"
                  ? "h-6 px-2 text-xs"
                  : triggerSize === "default"
                    ? "h-8"
                    : undefined
            }
            disabled={triggerDisabled}
            tabIndex={hideTrigger ? -1 : undefined}
            aria-hidden={hideTrigger || undefined}
          >
            {triggerLabel}
          </Button>
        }
      />
      <PopoverContent
        align={hideTrigger ? "center" : align}
        anchor={hideTrigger ? shellAnchorRef : undefined}
        positionMethod={hideTrigger ? "fixed" : undefined}
        className={contentClassName ?? LINK_PICKER_CONTENT_CLASS}
      >
        {hideTypeSelect ? null : (
          <select
            aria-label={typeAriaLabel}
            className={LINK_PICKER_FIELD_CLASS}
            value={typeValue}
            onChange={(event) => onTypeChange(event.target.value)}
          >
            {typeOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
        {extraHeader}
        {filterOptions && filterOptions.length > 0 && onFilterChange ? (
          <select
            aria-label={filterAriaLabel}
            className={LINK_PICKER_FIELD_CLASS}
            value={filterValue ?? ""}
            onChange={(event) => onFilterChange(event.target.value)}
          >
            {filterOptions.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : null}
        {hideSearch ? null : (
          <input
            type="search"
            aria-label={searchPlaceholder}
            className={LINK_PICKER_FIELD_CLASS}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={searchPlaceholder}
          />
        )}
        {extraBody}
        {hideResults ? null : (
        <ul className="max-h-56 overflow-y-auto">
          {results.length === 0 ? (
            <li className="px-2 py-3 text-center text-xs text-[var(--shell-text-muted)]">{emptyLabel}</li>
          ) : (
            results.map((result) => (
              <li key={result.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm text-[var(--shell-text-primary)] hover:bg-[color-mix(in_srgb,var(--shell-text-muted)_12%,transparent)]"
                  aria-label={
                    result.secondary ? `${result.label} ${result.secondary}` : result.label
                  }
                  onClick={() => onSelectResult(result.id)}
                >
                  <span className="min-w-0 truncate">{result.label}</span>
                  {result.secondary ? (
                    <span className="ml-auto shrink-0 text-xs text-[var(--shell-text-muted)]">
                      {result.secondary}
                    </span>
                  ) : null}
                </button>
              </li>
            ))
          )}
        </ul>
        )}
        {footer}
      </PopoverContent>
    </Popover>
  );
}
