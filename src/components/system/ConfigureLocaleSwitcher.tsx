"use client";

import { setConfigureLocaleAction } from "@/app/configure/database/locale-actions";
import { LocaleSwitcher } from "@/components/system/LocaleSwitcher";

export function ConfigureLocaleSwitcher({
  value,
  ariaLabel,
}: {
  value: string;
  ariaLabel?: string;
}) {
  return (
    <LocaleSwitcher
      value={value}
      ariaLabel={ariaLabel}
      onSelect={setConfigureLocaleAction}
      variant="installer"
    />
  );
}
