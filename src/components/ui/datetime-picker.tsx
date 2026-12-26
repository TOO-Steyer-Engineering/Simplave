"use client";

import * as React from "react";
import { format, parse, isValid } from "date-fns";
import { CalendarIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDateFnsLocale } from "@/lib/i18n/date-fns-locale";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import { BrowseMobileToolsNestingPause } from "@/components/ui/browse-mobile-tools-menu-context";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { parseIsoDate } from "@/components/ui/date-picker";
import { parseTime, toTimeString } from "@/components/ui/time-picker-utils";

export type DateTimePickerProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (isoLocal: string) => void;
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
};

const DATETIME_FORMAT = "yyyy-MM-dd'T'HH:mm";

function parseIsoDateTime(value: string | undefined): { date: Date; hour: number; minute: number } | null {
  if (!value) return null;
  const d = parse(value, DATETIME_FORMAT, new Date());
  if (!isValid(d)) return null;
  return { date: d, hour: d.getHours(), minute: d.getMinutes() };
}

function toIsoDateTime(date: Date, hour: number, minute: number): string {
  const next = new Date(date);
  next.setHours(hour, minute, 0, 0);
  return format(next, DATETIME_FORMAT);
}

/** Date + time picker (Popover, value `yyyy-MM-ddTHH:mm`). */
export function DateTimePicker({
  value,
  defaultValue,
  onChange,
  name,
  id,
  required,
  disabled,
  className,
  placeholder,
  "aria-label": ariaLabel,
}: DateTimePickerProps) {
  const { locale: appLocale, t } = useI18n();
  const dateFnsLocale = getDateFnsLocale(appLocale);
  const [open, setOpen] = React.useState(false);
  const [internal, setInternal] = React.useState(defaultValue ?? "");
  const isControlled = value !== undefined;
  const raw = isControlled ? (value ?? "") : internal;
  const parsed = parseIsoDateTime(raw);
  const selectedDate = parsed?.date;
  const pickLabel = placeholder ?? t("calendar.datePicker.pickDateTime");

  const [hour, setHour] = React.useState(parsed?.hour ?? 0);
  const [minute, setMinute] = React.useState(parsed?.minute ?? 0);

  React.useEffect(() => {
    if (isControlled) return;
    setInternal(defaultValue ?? "");
  }, [defaultValue, isControlled]);

  React.useEffect(() => {
    if (parsed) {
      setHour(parsed.hour);
      setMinute(parsed.minute);
    }
  }, [raw]);

  function commit(iso: string) {
    if (!isControlled) setInternal(iso);
    onChange?.(iso);
  }

  function commitParts(date: Date, h: number, m: number) {
    commit(toIsoDateTime(date, h, m));
  }

  const display =
    parsed && selectedDate
      ? `${format(selectedDate, "PPP", { locale: dateFnsLocale })} ${toTimeString(hour, minute)}`
      : null;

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
      <BrowseMobileToolsNestingPause>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          id={id}
          disabled={disabled}
          aria-label={ariaLabel ?? pickLabel}
          render={
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              data-empty={!parsed}
              className={cn(
                "w-full justify-start text-left font-normal data-[empty=true]:text-muted-foreground",
                className,
              )}
            />
          }
        >
          <CalendarIcon className="size-4 shrink-0" aria-hidden />
          {display ? <span>{display}</span> : <span>{pickLabel}</span>}
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            locale={dateFnsLocale}
            selected={selectedDate}
            defaultMonth={selectedDate ?? parseIsoDate(raw?.slice(0, 10))}
            onSelect={(d) => {
              if (!d) return;
              commitParts(d, hour, minute);
            }}
          />
          <div className="flex items-center gap-2 border-t p-2">
            <label className="flex items-center gap-1 text-xs text-muted-foreground">
              {t("calendar.datePicker.hour")}
              <select
                className="rounded-lg border bg-background px-1 py-0.5 text-sm text-foreground"
                value={hour}
                disabled={disabled}
                onChange={(e) => {
                  const h = Number(e.target.value);
                  setHour(h);
                  if (selectedDate) commitParts(selectedDate, h, minute);
                }}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>
                    {String(i).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1 text-xs text-muted-foreground">
              {t("calendar.datePicker.minute")}
              <select
                className="rounded-lg border bg-background px-1 py-0.5 text-sm text-foreground"
                value={minute}
                disabled={disabled}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setMinute(m);
                  if (selectedDate) {
                    commitParts(selectedDate, hour, m);
                    setOpen(false);
                  }
                }}
              >
                {Array.from({ length: 60 }, (_, i) => (
                  <option key={i} value={i}>
                    {String(i).padStart(2, "0")}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </PopoverContent>
      </Popover>
      </BrowseMobileToolsNestingPause>
    </>
  );
}
