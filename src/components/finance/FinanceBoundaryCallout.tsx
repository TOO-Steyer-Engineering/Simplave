import type { ReactNode } from "react";

/**
 * Einheitliche Callouts für Boundary-, MC-, no_due_date- und Kontext-Hinweise (Finance Surface Polish).
 * Fachliche Schweregrade bleiben über `variant` erkennbar; Stil ist konsolidiert.
 */
export type FinanceBoundaryCalloutVariant =
  | "boundary"
  | "mixedCurrency"
  | "noDueDate"
  | "neutralInfo"
  | "context";

const VARIANT_CLASS: Record<FinanceBoundaryCalloutVariant, string> = {
  boundary:
    "rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/70 px-4 py-3 text-sm text-[var(--status-warn-fg)] print:border-[var(--status-warn-border)] print:bg-[var(--status-warn-bg)] print:text-[var(--status-warn-fg)]",
  mixedCurrency:
    "rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]/80 px-4 py-3 text-xs text-[var(--status-bad-fg)] print:border-[var(--status-bad-border)] print:bg-[var(--status-bad-bg)] print:text-[var(--status-bad-fg)]",
  noDueDate:
    "rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] px-4 py-3 text-xs text-[var(--shell-text-primary)] print:border-[var(--shell-border-subtle)] print:bg-white print:text-[var(--shell-text-primary)] dark:print:bg-white",
  neutralInfo:
    "rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 px-4 py-3 text-sm text-[var(--shell-text-primary)] print:border-input print:bg-white print:text-[var(--shell-text-primary)] dark:print:bg-white",
  context:
    "rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/60 px-3 py-2 text-xs text-[var(--status-warn-fg)]/90 print:border-[var(--status-warn-border)] print:bg-[var(--status-warn-bg)] print:text-[var(--status-warn-fg)]",
};

export function FinanceBoundaryCallout({
  variant,
  children,
  className,
}: {
  variant: FinanceBoundaryCalloutVariant;
  children: ReactNode;
  className?: string;
}) {
  return <div className={`${VARIANT_CLASS[variant]} ${className ?? ""}`.trim()}>{children}</div>;
}
