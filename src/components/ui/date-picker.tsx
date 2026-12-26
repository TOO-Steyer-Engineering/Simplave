"use client";

import * as React from "react";
import { format, parse, isValid, startOfDay } from "date-fns";
import { CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { formControlTypographyClass } from "@/lib/ui/form-control-typography";
import { isShellFilterTriggerClass } from "@/lib/ui/shell-filter-control-classes";
import { getDateFnsLocale } from "@/lib/i18n/date-fns-locale";
import { useI18n } from "@/i18n/I18nProvider";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { BrowseMobileToolsNestingPause } from "@/components/ui/browse-mobile-tools-menu-context";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type DatePickerProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (isoDate: string) => void;
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  min?: string;
  max?: string;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
  /** z-index für Kalender-Popover (z. B. in Dropdown-Menüs über z-[100]). */
  popoverPositionerClassName?: string;
  /**
   * Kalender-Caption: `dropdown` zeigt Monat- und Jahr-Auswahl
   * (sinnvoll für Geburtsdaten statt Monat-für-Monat navigieren).
   */
  captionLayout?: React.ComponentProps<typeof Calendar>["captionLayout"];
  /** Frühester Monat in Dropdown-Navigation (react-day-picker v10). */
  startMonth?: Date;
  /** Spätester Monat in Dropdown-Navigation. */
  endMonth?: Date;
  /** Anfangsmonat im Kalender, wenn kein Wert gesetzt ist. */
  defaultMonth?: Date;
  /** Jahre im Dropdown absteigend (neueste zuerst). */
  reverseYears?: boolean;
  /** Optionale Anzeigeformatierung für den ausgewählten ISO-Wert. */
  formatSelected?: (isoDate: string) => string;
};

const ISO_FORMAT = "yyyy-MM-dd";

export function parseIsoDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = parse(value, ISO_FORMAT, new Date());
  return isValid(d) ? d : undefined;
}

function toIsoDate(d: Date): string {
  return format(d, ISO_FORMAT);
}

function buildDisabledMatcher(min?: string, max?: string) {
  const minDate = parseIsoDate(min);
  const maxDate = parseIsoDate(max);
  if (!minDate && !maxDate) return undefined;
  return (date: Date) => {
    const day = startOfDay(date);
    if (minDate && day < startOfDay(minDate)) return true;
    if (maxDate && day > startOfDay(maxDate)) return true;
    return false;
  };
}

/** Sinnvoller Default-Bereich für Geburtsdaten (ca. 120 Jahre bis heute). */
export function birthDateCalendarBounds(now = new Date()) {
  return {
    startMonth: new Date(now.getFullYear() - 120, 0),
    endMonth: new Date(now.getFullYear(), now.getMonth()),
    max: toIsoDate(now),
    /** Ohne Wert: Kalender öffnet bei ~30 Jahren zurück statt „heute“. */
    defaultMonth: new Date(now.getFullYear() - 30, 0),
  };
}

/** shadcn-style Date Picker (Button + Calendar + Popover, ISO `yyyy-MM-dd`). */
export function DatePicker({
  value,
  defaultValue,
  onChange,
  name,
  id,
  required,
  disabled,
  min,
  max,
  className,
  placeholder,
  "aria-label": ariaLabel,
  popoverPositionerClassName,
  captionLayout,
  startMonth,
  endMonth,
  defaultMonth,
  reverseYears,
  formatSelected,
}: DatePickerProps) {
  const mounted = useClientMounted();
  const { locale: appLocale, t } = useI18n();
  const dateFnsLocale = getDateFnsLocale(appLocale);
  const [open, setOpen] = React.useState(false);
  const selectInteractionAtRef = React.useRef(0);
  const [internal, setInternal] = React.useState(defaultValue ?? "");
  const isControlled = value !== undefined;
  const raw = isControlled ? (value ?? "") : internal;
  const selected = parseIsoDate(raw);
  const pickLabel = placeholder ?? t("calendar.datePicker.pickDate");

  React.useEffect(() => {
    if (isControlled) return;
    setInternal(defaultValue ?? "");
  }, [defaultValue, isControlled]);

  function commit(iso: string) {
    if (!isControlled) setInternal(iso);
    onChange?.(iso);
  }

  function clearIfInvalid(next: string) {
    if (!next) {
      if (!isControlled) setInternal("");
      onChange?.("");
    }
  }

  const disabledDays = buildDisabledMatcher(min, max);
  const shellFilterTrigger = isShellFilterTriggerClass(className);
  const triggerClassName = cn(
    "h-8 w-full justify-start rounded-[5px] text-left font-medium data-[empty=true]:text-muted-foreground",
    formControlTypographyClass,
    !shellFilterTrigger && "border-input !border-[color:var(--input)]",
    className,
  );
  const triggerVariant = shellFilterTrigger ? "ghost" : "outline";

  const hiddenInput =
    name ? (
      <input
        type="hidden"
        name={name}
        value={raw}
        required={required}
        tabIndex={-1}
        aria-hidden
        onChange={() => {}}
      />
    ) : null;

  const triggerButton = (
    <Button
      type="button"
      variant={triggerVariant}
      disabled={disabled}
      data-empty={!selected}
      id={id}
      aria-label={ariaLabel ?? pickLabel}
      className={triggerClassName}
    >
      <CalendarIcon className="size-4 shrink-0" aria-hidden />
      {selected ? (
        formatSelected ? formatSelected(toIsoDate(selected)) : format(selected, "PPP", { locale: dateFnsLocale })
      ) : (
        <span>{pickLabel}</span>
      )}
    </Button>
  );

  if (!mounted) {
    return (
      <>
        {hiddenInput}
        {triggerButton}
      </>
    );
  }

  return (
    <>
      {hiddenInput}
      <BrowseMobileToolsNestingPause>
      <Popover
        open={open}
        onOpenChange={(next, details) => {
          // Monat/Jahr sind native Selects: am iPad öffnet sich ein System-Picker außerhalb
          // des DOM, das wertet der Popover als Klick daneben bzw. Fokusverlust und schließt.
          if (
            !next &&
            (details.reason === "outside-press" || details.reason === "focus-out") &&
            (Date.now() - selectInteractionAtRef.current < 1500 ||
              (document.activeElement instanceof HTMLSelectElement &&
                Boolean(document.activeElement.closest("[data-slot=calendar]"))))
          ) {
            details.cancel();
            return;
          }
          setOpen(next);
        }}
      >
        <PopoverTrigger
          disabled={disabled}
          aria-label={ariaLabel ?? pickLabel}
          render={
            <Button
              type="button"
              variant={triggerVariant}
              disabled={disabled}
              data-empty={!selected}
              id={id}
              className={triggerClassName}
            />
          }
        >
          <CalendarIcon className="size-4 shrink-0" aria-hidden />
          {selected ? (
            formatSelected ? formatSelected(toIsoDate(selected)) : format(selected, "PPP", { locale: dateFnsLocale })
          ) : (
            <span>{pickLabel}</span>
          )}
        </PopoverTrigger>
        <PopoverContent
          className="w-auto p-0"
          align="start"
          positionerClassName={popoverPositionerClassName}
        >
          <div
            onPointerDownCapture={(event) => {
              if (event.target instanceof HTMLSelectElement) {
                selectInteractionAtRef.current = Date.now();
              }
            }}
            onFocusCapture={(event) => {
              if (event.target instanceof HTMLSelectElement) {
                selectInteractionAtRef.current = Date.now();
              }
            }}
            onChangeCapture={(event) => {
              if (event.target instanceof HTMLSelectElement) {
                selectInteractionAtRef.current = Date.now();
              }
            }}
          >
          <Calendar
            mode="single"
            locale={dateFnsLocale}
            selected={selected}
            defaultMonth={selected ?? defaultMonth}
            disabled={disabledDays}
            captionLayout={captionLayout}
            startMonth={startMonth}
            endMonth={endMonth}
            reverseYears={reverseYears}
            onSelect={(d) => {
              if (!d) {
                clearIfInvalid("");
                return;
              }
              commit(toIsoDate(d));
              setOpen(false);
            }}
          />
          </div>
        </PopoverContent>
      </Popover>
      </BrowseMobileToolsNestingPause>
    </>
  );
}
