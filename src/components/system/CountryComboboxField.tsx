"use client";

import * as React from "react";
import { CountryCombobox } from "@/components/system/CountryCombobox";

type CountryComboboxFieldProps = {
  /** Form-Field-Name, wird intern an ein <input type="hidden"> weitergereicht. */
  name: string;
  defaultValue?: string;
  id?: string;
  ariaLabel?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
};

/**
 * Drop-in-Ersatz fuer ein freies `<input name="country">` in nativen HTML-Forms
 * mit Server-Actions. Haelt den ausgewaehlten Wert selbst, sodass aufrufende
 * Server-Components keinen Client-Zustand benoetigen.
 */
export function CountryComboboxField({
  name,
  defaultValue,
  id,
  ariaLabel,
  invalid,
  disabled,
  className,
}: CountryComboboxFieldProps) {
  const [value, setValue] = React.useState<string>((defaultValue ?? "").toUpperCase());

  return (
    <CountryCombobox
      name={name}
      value={value}
      onChange={setValue}
      id={id}
      ariaLabel={ariaLabel}
      invalid={invalid}
      disabled={disabled}
      className={className}
    />
  );
}
