"use client";

import * as React from "react";
import { CheckIcon, CircleIcon } from "lucide-react";

import { useT } from "@/i18n/useT";
import {
  PASSWORD_MIN_LENGTH,
  PASSWORD_RECOMMENDED_LENGTH,
} from "@/lib/auth/password-policy";
import { cn } from "@/lib/utils";

type StrengthLevel = 0 | 1 | 2 | 3 | 4;

type Criterion = {
  key: string;
  label: string;
  met: boolean;
  required?: boolean;
};

const LEVEL_META: Record<
  StrengthLevel,
  { labelKey: string; bar: string; text: string }
> = {
  0: { labelKey: "veryWeak", bar: "bg-[var(--status-bad)]", text: "text-[var(--status-bad-fg)]" },
  1: { labelKey: "weak", bar: "bg-[var(--status-warn)]", text: "text-[var(--status-warn-fg)]" },
  2: { labelKey: "fair", bar: "bg-[var(--status-warn)]", text: "text-[var(--status-warn-fg)]" },
  3: { labelKey: "good", bar: "bg-[var(--status-ok)]", text: "text-[var(--status-ok-fg)]" },
  4: { labelKey: "strong", bar: "bg-[var(--status-ok)]", text: "text-[var(--status-ok-fg)]" },
};

export function evaluatePasswordStrength(password: string): {
  level: StrengthLevel;
  variety: number;
  hasMinLength: boolean;
} {
  const len = password.length;
  const lower = /[a-z]/.test(password);
  const upper = /[A-Z]/.test(password);
  const number = /\d/.test(password);
  const special = /[^A-Za-z0-9]/.test(password);
  const variety = [lower, upper, number, special].filter(Boolean).length;

  let score = 0;
  if (len >= 8) score += 1;
  if (len >= PASSWORD_MIN_LENGTH) score += 1;
  if (len >= PASSWORD_RECOMMENDED_LENGTH) score += 1;
  if (variety >= 2) score += 1;
  if (variety >= 3) score += 1;

  // Unter der Pflicht-Mindestlaenge nie ueber "schwach" hinaus.
  if (len < PASSWORD_MIN_LENGTH) score = Math.min(score, 1);

  const level = Math.min(4, Math.max(0, score - 1)) as StrengthLevel;
  return { level, variety, hasMinLength: len >= PASSWORD_MIN_LENGTH };
}

export function PasswordStrengthMeter({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const t = useT();

  const { level } = React.useMemo(
    () => evaluatePasswordStrength(value),
    [value],
  );

  if (!value) return null;

  const meta = LEVEL_META[level];
  const segments = level + 1;

  const criteria: Criterion[] = [
    {
      key: "reqMinLength",
      label: t("auth.firstSetup.strength.reqMinLength"),
      met: value.length >= PASSWORD_MIN_LENGTH,
      required: true,
    },
    {
      key: "recLength",
      label: t("auth.firstSetup.strength.recLength"),
      met: value.length >= PASSWORD_RECOMMENDED_LENGTH,
    },
    {
      key: "recLower",
      label: t("auth.firstSetup.strength.recLower"),
      met: /[a-z]/.test(value),
    },
    {
      key: "recUpper",
      label: t("auth.firstSetup.strength.recUpper"),
      met: /[A-Z]/.test(value),
    },
    {
      key: "recNumber",
      label: t("auth.firstSetup.strength.recNumber"),
      met: /\d/.test(value),
    },
    {
      key: "recSpecial",
      label: t("auth.firstSetup.strength.recSpecial"),
      met: /[^A-Za-z0-9]/.test(value),
    },
  ];

  return (
    <div className={cn("mt-2 space-y-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {t("auth.firstSetup.strength.label")}
        </span>
        <span className={cn("text-xs font-semibold", meta.text)}>
          {t(`auth.firstSetup.strength.${meta.labelKey}`)}
        </span>
      </div>

      <div className="flex gap-1" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors",
              i < segments ? meta.bar : "bg-[var(--shell-muted-bg)]",
            )}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        {criteria.map((c) => (
          <li
            key={c.key}
            className={cn(
              "flex items-center gap-1.5 text-xs",
              c.met
                ? "text-[var(--status-ok-fg)]"
                : c.required
                  ? "text-[var(--status-bad-fg)]"
                  : "text-muted-foreground",
            )}
          >
            {c.met ? (
              <CheckIcon className="size-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {c.label}
              {c.required ? " *" : ""}
            </span>
          </li>
        ))}
      </ul>

      <p className="text-[11px] text-muted-foreground">
        {t("auth.firstSetup.strength.hint")}
      </p>
    </div>
  );
}
