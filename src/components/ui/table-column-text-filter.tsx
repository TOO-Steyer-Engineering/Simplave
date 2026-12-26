"use client";

import { Input } from "@/components/ui/input";
import { useT } from "@/i18n/useT";

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

/** Textfeld für AppTableColumnHeader filterPanel (Spaltenfilter). */
export function TableColumnTextFilter({ value, onChange, placeholder }: Props) {
  const t = useT();
  return (
    <Input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder ?? t("common.search")}
      className="h-8 text-xs"
    />
  );
}
