"use client";

import { useT } from "@/i18n/useT";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";

export default function DatePickerMini(props: {
  value: string;
  onChange: (nextISO: string) => void;
  disabled?: boolean;
  label?: string;
}) {
  const t = useT();

  return (
    <div className="space-y-1">
      {props.label ? (
        <Label className="text-xs text-muted-foreground">{props.label}</Label>
      ) : null}
      <DatePicker
        value={props.value}
        onChange={props.onChange}
        disabled={props.disabled}
        aria-label={props.label ?? t("calendar.datePicker.openCalendar")}
        className="w-[140px]"
      />
    </div>
  );
}
