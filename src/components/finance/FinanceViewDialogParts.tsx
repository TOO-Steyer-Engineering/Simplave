import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { financeViewDialogBodyOuterClass, modalDialogViewContentClass } from "@/lib/ui/dialog-form-patterns";

export { ModalDialogBody } from "@/components/ui/modal-dialog-body";

/** Einheitliche Footer-Button-Größe für alle View-/Ansichts-Dialoge. */
export const FINANCE_VIEW_DIALOG_BUTTON_SIZE = "sm" as const;

export function FinanceViewDialogLinkButton({
  href,
  children,
  variant = "default",
  icon,
}: {
  href: string;
  children: ReactNode;
  variant?: "default" | "outline";
  icon?: ReactNode;
}) {
  return (
    <Button variant={variant} size={FINANCE_VIEW_DIALOG_BUTTON_SIZE} nativeButton={false} render={<Link href={href} />}>
      {icon}
      {children}
    </Button>
  );
}

export function FinanceViewDialogCloseButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size={FINANCE_VIEW_DIALOG_BUTTON_SIZE}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

export function FinanceViewDialogPrimaryButton({
  onClick,
  children,
  icon,
}: {
  onClick: () => void;
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="default"
      size={FINANCE_VIEW_DIALOG_BUTTON_SIZE}
      onClick={onClick}
    >
      {icon}
      {children}
    </Button>
  );
}

/** Einheitliches View-Dialog-Layout (gleiche Größe wie alle Modals). */
export const financeViewDialogContentClass = modalDialogViewContentClass;

export const financeViewDialogHeaderClass =
  "gap-3 border-b px-7 py-6 sm:px-8 sm:py-7";

/** @deprecated Direkt `ModalDialogBody` verwenden. */
export const financeViewDialogBodyClass = financeViewDialogBodyOuterClass;

/** Bautagebuch-Body: Scroll nur in den Tabs. */
export const financeViewDialogSiteLogBodyClass =
  "flex min-h-0 flex-1 flex-col overflow-hidden space-y-0";

export const financeViewDialogFooterClass = "border-t px-4 py-3 sm:px-8 sm:py-7";

export const financeViewDialogFieldGridClass =
  "grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2";

/** Betragszeile (Netto / Steuer / Brutto) — eine Karte, nicht im Feld-Raster. */
export const financeViewDialogMetricStripClass =
  "grid grid-cols-1 gap-6 rounded-[5px] border border-border bg-muted/25 px-6 py-5 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]";

export const financeViewDialogDateRowClass =
  "grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3";

export const financeViewDialogContactFieldsClass = "space-y-5";

export const financeViewDialogTitleClass = "text-lg leading-snug";

export const financeViewDialogFooterActionsClass = "flex flex-wrap gap-3";

export function FinanceViewDialogViewField({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="text-sm font-medium leading-relaxed">{value ?? "—"}</div>
    </div>
  );
}

export function FinanceViewDialogMetricField({
  label,
  value,
  className,
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <div className="text-xl font-semibold tabular-nums leading-none tracking-tight">
        {value ?? "—"}
      </div>
    </div>
  );
}
