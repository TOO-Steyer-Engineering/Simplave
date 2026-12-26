import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TreePageSectionVariant = "quiet" | "structured";

const variantClass: Record<TreePageSectionVariant, string> = {
  /** Default: leichte neutrale Section (PG-05) – Profil-Referenz */
  quiet: "ui-section",
  /** Etwas stärker für komplexe Seiten – gleiche Systematik (PG-06) */
  structured: "ui-section",
};

/**
 * Standardisierte Inhalts-Section – kein Full-Page-Container (PG-05).
 * Padding/Titel an Overview-Dashboard-Panels angeglichen (`p-4`, Shell-Tokens).
 */
export function TreePageSection({
  children,
  title,
  variant = "quiet",
  className = "",
}: {
  children: ReactNode;
  title?: ReactNode;
  variant?: TreePageSectionVariant;
  className?: string;
}) {
  return (
    <section
      className={cn(
        variantClass[variant],
        "flex flex-col gap-3 border-[color:var(--shell-border-subtle)] p-4 max-sm:!rounded-none max-sm:!border-x-0 max-sm:!p-3 max-sm:!pt-2 max-sm:!shadow-none",
        className,
      )}
    >
      {title ? (
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{title}</h2>
      ) : null}
      {children}
    </section>
  );
}
