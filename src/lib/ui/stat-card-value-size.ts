/**
 * KPI-Werte in Stat-Karten: längere formatierte Beträge kleiner setzen,
 * damit nichts über den Kartenrand hinausläuft.
 */
export type StatCardValueSizeVariant = "compact" | "emphasis";

const EMPHASIS_STEPS: { minLen: number; className: string }[] = [
  { minLen: 22, className: "text-[0.65rem] leading-tight sm:text-xs" },
  { minLen: 18, className: "text-xs leading-tight sm:text-sm" },
  { minLen: 14, className: "text-sm leading-tight sm:text-base" },
  { minLen: 11, className: "text-base leading-tight sm:text-lg" },
  { minLen: 8, className: "text-lg leading-tight sm:text-xl" },
  { minLen: 0, className: "text-xl leading-tight sm:text-2xl" },
];

const COMPACT_STEPS: { minLen: number; className: string }[] = [
  { minLen: 22, className: "text-[0.65rem] leading-tight sm:text-xs" },
  { minLen: 18, className: "text-xs leading-tight sm:text-sm" },
  { minLen: 14, className: "text-sm leading-tight sm:text-base" },
  { minLen: 10, className: "text-base leading-tight sm:text-lg" },
  { minLen: 0, className: "text-lg leading-tight sm:text-xl" },
];

export function statCardValueSizeClass(
  value: string,
  variant: StatCardValueSizeVariant = "compact",
): string {
  const len = value.trim().length;
  const steps = variant === "emphasis" ? EMPHASIS_STEPS : COMPACT_STEPS;
  return steps.find((step) => len >= step.minLen)?.className ?? COMPACT_STEPS.at(-1)!.className;
}

export const STAT_CARD_VALUE_BASE_CLASS =
  "ui-stat-card-value mt-2 block w-full min-w-0 max-w-full break-words";
