"use client";

import * as React from "react";
import { format, parse, isValid, startOfMonth } from "date-fns";
import { CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDateFnsLocale } from "@/lib/i18n/date-fns-locale";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import {
  clampMonthYearToYearMonths,
  monthIndicesForYear,
  resolveRestrictedYearMonths,
  unrestrictedPickerYears,
  yearsFromYearMonths,
} from "@/lib/finance/month-picker-options";

export type MonthPickerProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (isoMonth: string) => void;
  /** Nur Monate mit Daten (`yyyy-MM`); fehlend = voller Bereich 2024–aktuelles Jahr. */
  availableMonths?: string[];
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
};

const MONTH_FORMAT = "yyyy-MM";

export function parseIsoMonth(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = parse(value, MONTH_FORMAT, new Date());
  return isValid(d) ? startOfMonth(d) : undefined;
}

function toIsoMonth(d: Date): string {
  return format(startOfMonth(d), MONTH_FORMAT);
}

function monthYearFromDate(d: Date): { month: number; year: number } {
  return { month: d.getMonth(), year: d.getFullYear() };
}

/** Month picker (inline Monat/Jahr-Dropdowns unter dem Trigger, value `yyyy-MM`). */
export function MonthPicker({
  value,
  defaultValue,
  onChange,
  availableMonths,
  name,
  id,
  required,
  disabled,
  className,
  placeholder,
  "aria-label": ariaLabel,
}: MonthPickerProps) {
  const { locale: appLocale, t } = useI18n();
  const dateFnsLocale = getDateFnsLocale(appLocale);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const [internal, setInternal] = React.useState(defaultValue ?? "");
  const isControlled = value !== undefined;
  const raw = isControlled ? (value ?? "") : internal;
  const selected = parseIsoMonth(raw);
  const pickLabel = placeholder ?? t("calendar.datePicker.pickMonth");

  const { restricted, yearMonths } = React.useMemo(
    () => resolveRestrictedYearMonths(availableMonths, raw),
    [availableMonths, raw],
  );

  const monthLabels = React.useMemo(
    () =>
      Array.from({ length: 12 }, (_, month) =>
        format(new Date(2000, month, 1), "LLLL", { locale: dateFnsLocale }),
      ),
    [dateFnsLocale],
  );

  const years = React.useMemo(() => {
    if (restricted) return yearsFromYearMonths(yearMonths);
    return unrestrictedPickerYears();
  }, [restricted, yearMonths]);

  const draftMonthOptions = React.useCallback(
    (year: number) => {
      if (!restricted) return Array.from({ length: 12 }, (_, month) => month);
      return monthIndicesForYear(yearMonths, year);
    },
    [restricted, yearMonths],
  );

  const [draft, setDraft] = React.useState(() => monthYearFromDate(selected ?? new Date()));

  React.useEffect(() => {
    if (isControlled) return;
    setInternal(defaultValue ?? "");
  }, [defaultValue, isControlled]);

  React.useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      const parsed = monthYearFromDate(parseIsoMonth(raw) ?? new Date());
      setDraft(
        restricted
          ? clampMonthYearToYearMonths(yearMonths, parsed.month, parsed.year)
          : parsed,
      );
    }
    setOpen(nextOpen);
  }

  function commit(iso: string) {
    if (!isControlled) setInternal(iso);
    onChange?.(iso);
  }

  function applyDraft(month: number, year: number) {
    const next = restricted ? clampMonthYearToYearMonths(yearMonths, month, year) : { month, year };
    setDraft(next);
    commit(toIsoMonth(new Date(next.year, next.month, 1)));
    setOpen(false);
  }

  const visibleMonthIndices = draftMonthOptions(draft.year);

  return (
    <>
      {name ? (
        <input
          type="hidden"
          name={name}
          value={raw}
          required={required}
          tabIndex={-1}
          aria-hidden
          onChange={() => {}}
        />
      ) : null}
      <div ref={rootRef} className={cn("relative w-full", className)}>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          data-empty={!selected}
          aria-label={ariaLabel ?? pickLabel}
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => handleOpenChange(!open)}
          className={cn(
            "w-full justify-start text-left font-normal data-[empty=true]:text-muted-foreground",
            className,
          )}
        >
          <CalendarIcon className="size-4 shrink-0" aria-hidden />
          {selected ? (
            format(selected, "LLLL yyyy", { locale: dateFnsLocale })
          ) : (
            <span>{pickLabel}</span>
          )}
        </Button>

        {open ? (
          <div
            role="listbox"
            aria-label={pickLabel}
            className={cn(
              "absolute top-[calc(100%+0.25rem)] left-0 z-[100] w-max min-w-[16rem] rounded-[5px] border border-border bg-popover p-3 text-popover-foreground shadow-md ring-1 ring-foreground/10",
              "animate-in fade-in-0 slide-in-from-top-1 duration-100",
            )}
          >
            <div className="flex items-center gap-2">
              <NativeSelect
                aria-label={t("calendar.datePicker.pickMonth")}
                className="min-w-0 flex-1"
                value={String(draft.month)}
                onChange={(event) => {
                  applyDraft(Number(event.target.value), draft.year);
                }}
              >
                {visibleMonthIndices.map((month) => (
                  <option key={month} value={month}>
                    {monthLabels[month]}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={t("calendar.datePicker.pickYear")}
                className="w-[5.5rem] shrink-0"
                value={String(draft.year)}
                onChange={(event) => {
                  const year = Number(event.target.value);
                  const months = draftMonthOptions(year);
                  const month = months.includes(draft.month) ? draft.month : (months[0] ?? draft.month);
                  applyDraft(month, year);
                }}
              >
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
