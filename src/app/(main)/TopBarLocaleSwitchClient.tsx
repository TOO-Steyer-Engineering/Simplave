"use client";

import { setLocaleOverrideAction } from "@/app/(main)/actions/localeOverride";
import { LocaleSwitcher } from "@/components/system/LocaleSwitcher";

export default function TopBarLocaleSwitchClient(props: {
  value: string;
  ariaLabel?: string;
}) {
  return (
    <LocaleSwitcher
      value={props.value}
      ariaLabel={props.ariaLabel}
      onSelect={setLocaleOverrideAction}
      variant="shell"
    />
  );
}
