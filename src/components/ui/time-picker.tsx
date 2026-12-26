"use client";

import * as React from "react";
import { ClockIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/I18nProvider";
import { Button } from "@/components/ui/button";
import { BrowseMobileToolsNestingPause } from "@/components/ui/browse-mobile-tools-menu-context";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { parseTime, toTimeString } from "@/components/ui/time-picker-utils";

export type TimePickerProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (time: string) => void;
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
/** Minuten in 5er-Schritten; ein abweichender gespeicherter Wert kommt dazu. */
const MINUTE_STEPS = Array.from({ length: 12 }, (_, i) => i * 5);

/** Time picker (Popover + hour/minute lists, value `HH:mm`). */
export function TimePicker({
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
}: TimePickerProps) {
  const { t } = useI18n();
  const [open, setOpen] = React.useState(false);
  const [internal, setInternal] = React.useState(defaultValue ?? "");
  const isControlled = value !== undefined;
  const raw = isControlled ? (value ?? "") : internal;
  const parsed = parseTime(raw);
  const pickLabel = placeholder ?? t("calendar.datePicker.pickTime");
  const minutes =
    parsed && !MINUTE_STEPS.includes(parsed.minute)
      ? [...MINUTE_STEPS, parsed.minute].sort((a, b) => a - b)
      : MINUTE_STEPS;
  const listRef = React.useRef<HTMLDivElement>(null);

  // Beim Öffnen die gewählte Stunde und Minute in den sichtbaren Bereich holen.
  React.useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      listRef.current
        ?.querySelectorAll<HTMLElement>("[data-selected=true]")
        .forEach((el) => el.scrollIntoView({ block: "center" }));
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  React.useEffect(() => {
    if (isControlled) return;
    setInternal(defaultValue ?? "");
  }, [defaultValue, isControlled]);

  function commit(time: string) {
    if (!isControlled) setInternal(time);
    onChange?.(time);
  }

  function selectHour(hour: number) {
    const minute = parsed?.minute ?? 0;
    commit(toTimeString(hour, minute));
  }

  function selectMinute(minute: number) {
    const hour = parsed?.hour ?? 0;
    commit(toTimeString(hour, minute));
    setOpen(false);
  }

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
          <ClockIcon className="size-4 shrink-0" aria-hidden />
          {parsed ? <span>{raw}</span> : <span>{pickLabel}</span>}
        </PopoverTrigger>
        {/* Feste, schmale Breite: zwei Spalten direkt unter dem Feld (nicht über die ganze Seite). */}
        <PopoverContent
          className="w-[10.5rem] max-w-[10.5rem] min-w-0 p-1.5"
          positionerClassName="w-auto max-w-[10.5rem]"
          align="start"
          data-time-picker-popup
        >
          <div ref={listRef} className="flex w-[9.5rem] gap-1" data-time-picker-lists>
            <div className="max-h-56 w-1/2 overflow-y-auto overscroll-contain">
              <div className="sticky top-0 bg-popover px-1 pb-1 text-center text-[11px] font-medium text-muted-foreground">
                {t("calendar.datePicker.hour")}
              </div>
              {HOURS.map((hour) => (
                <Button
                  key={hour}
                  type="button"
                  variant={parsed?.hour === hour ? "default" : "ghost"}
                  size="sm"
                  data-selected={parsed?.hour === hour}
                  className="h-7 w-full justify-center font-normal tabular-nums"
                  onClick={() => selectHour(hour)}
                >
                  {String(hour).padStart(2, "0")}
                </Button>
              ))}
            </div>
            <div className="max-h-56 w-1/2 overflow-y-auto overscroll-contain">
              <div className="sticky top-0 bg-popover px-1 pb-1 text-center text-[11px] font-medium text-muted-foreground">
                {t("calendar.datePicker.minute")}
              </div>
              {minutes.map((minute) => (
                <Button
                  key={minute}
                  type="button"
                  variant={parsed?.minute === minute ? "default" : "ghost"}
                  size="sm"
                  data-selected={parsed?.minute === minute}
                  className="h-7 w-full justify-center font-normal tabular-nums"
                  onClick={() => selectMinute(minute)}
                >
                  {String(minute).padStart(2, "0")}
                </Button>
              ))}
            </div>
          </div>
        </PopoverContent>
      </Popover>
      </BrowseMobileToolsNestingPause>
    </>
  );
}
