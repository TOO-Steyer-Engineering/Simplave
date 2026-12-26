"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FlagIcon, FLAG_LOCALES, type FlagLocale } from "@/components/system/FlagIcon";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  selectTriggerVariants,
} from "@/components/ui/select";
import { useClientMounted } from "@/lib/react/use-client-mounted";
import { cn } from "@/lib/utils";

function getLangCode(locale: string): FlagLocale {
  const lower = (locale || "").toLowerCase();
  for (const candidate of FLAG_LOCALES) {
    if (lower.startsWith(candidate)) return candidate;
  }
  return "de";
}

const LOCALE_LABELS: Record<FlagLocale, string> = {
  de: "Deutsch",
  en: "English",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  nl: "Nederlands",
  pl: "Polski",
  ru: "Русский",
};

type LocaleSwitcherProps = {
  value: string;
  ariaLabel?: string;
  onSelect: (locale: FlagLocale) => Promise<void>;
  variant?: "shell" | "installer";
  className?: string;
};

export function LocaleSwitcher({
  value,
  ariaLabel,
  onSelect,
  variant = "shell",
  className,
}: LocaleSwitcherProps) {
  const router = useRouter();
  const mounted = useClientMounted();
  const [pending, startTransition] = React.useTransition();
  const current = getLangCode(value);

  const handleValueChange = (next: FlagLocale | null) => {
    if (!next || next === current) return;
    startTransition(async () => {
      await onSelect(next);
      router.refresh();
    });
  };

  const triggerClassName = cn(
    "ui-locale-switcher-trigger ui-topbar-select-trigger w-auto gap-2 px-2.5 shadow-none",
    variant === "shell" && "text-foreground",
    variant === "installer" &&
      "border-[var(--shell-border-strong)] bg-[var(--shell-card-bg)] hover:bg-[var(--shell-muted-bg)]",
    className,
  );

  if (!mounted) {
    return (
      <div
        aria-hidden
        className={cn(
          "flex items-center justify-between rounded-lg border border-border bg-background",
          selectTriggerVariants,
          triggerClassName,
        )}
        data-size="topbar"
      >
        <FlagIcon
          lang={current}
          title={LOCALE_LABELS[current]}
          className="h-4 w-6 overflow-hidden rounded-[3px]"
        />
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-inherit">
          {current.toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <Select value={current} onValueChange={handleValueChange} disabled={pending}>
      <SelectTrigger
        aria-label={ariaLabel ?? "Language"}
        title={LOCALE_LABELS[current]}
        size="topbar"
        className={triggerClassName}
      >
        <FlagIcon
          lang={current}
          title={LOCALE_LABELS[current]}
          className="h-4 w-6 overflow-hidden rounded-[3px]"
        />
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-inherit">
          {current.toUpperCase()}
        </span>
      </SelectTrigger>

      <SelectContent
        align="end"
        positionerClassName="z-[1100]"
        className={cn("min-w-[12rem]", variant === "installer" && "ui-installer-popover")}
      >
        {FLAG_LOCALES.map((locale) => (
          <SelectItem
            key={locale}
            value={locale}
            className={
              variant === "installer"
                ? "text-[#171717] data-highlighted:bg-[#eeeeee] data-highlighted:text-[#171717] focus:bg-[#eeeeee] focus:text-[#171717] data-highlighted:[&_span]:text-[#171717] focus:[&_span]:text-[#171717] [&_span.text-muted-foreground]:text-[#737373] data-highlighted:[&_span.text-muted-foreground]:text-[#737373]"
                : undefined
            }
          >
            <span className="flex w-full min-w-0 items-center gap-2">
              <FlagIcon
                lang={locale}
                title={LOCALE_LABELS[locale]}
                className="h-4 w-6 shrink-0 overflow-hidden rounded-[3px]"
              />
              <span className="min-w-0 flex-1 truncate font-medium">{LOCALE_LABELS[locale]}</span>
              <span className="shrink-0 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {locale.toUpperCase()}
              </span>
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
