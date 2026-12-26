"use client";

import { setLocaleOverrideAction } from "@/app/(main)/actions/localeOverride";
import { LocaleSwitcher } from "@/components/system/LocaleSwitcher";

export function OnboardingLocaleSwitcher({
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
      onSelect={setLocaleOverrideAction}
      variant="installer"
    />
  );
}
