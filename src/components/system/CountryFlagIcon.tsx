"use client";

import * as React from "react";
import * as Flags from "country-flag-icons/react/3x2";

import { cn } from "@/lib/utils";

type Props = {
  code: string;
  className?: string;
  title?: string;
};

const flagComponents = Flags as Record<
  string,
  React.ComponentType<React.SVGProps<SVGSVGElement>>
>;

function FallbackFlag({
  className,
  title,
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 16"
      width={24}
      height={16}
      className={className}
      role="img"
      aria-label={title}
    >
      {title ? <title>{title}</title> : null}
      <rect width={24} height={16} fill="#e2e8f0" />
      <rect
        width={24}
        height={16}
        fill="none"
        stroke="rgba(15,23,42,0.18)"
        strokeWidth={0.6}
      />
    </svg>
  );
}

/** ISO-3166 alpha-2 Länderflagge als SVG (keine Emoji-Regionalindikatoren). */
export function CountryFlagIcon({ code, className, title }: Props) {
  const upper = code.trim().toUpperCase();
  const Flag = upper.length === 2 ? flagComponents[upper] : undefined;

  if (!Flag) {
    return (
      <FallbackFlag
        className={cn("h-4 w-6 shrink-0 rounded-sm", className)}
        title={title ?? upper}
      />
    );
  }

  return (
    <Flag
      className={cn("h-4 w-6 shrink-0 rounded-sm", className)}
      aria-label={title}
      role="img"
    />
  );
}
