import type { ReactNode } from "react";

export type ProjectCommercialsStrandSectionProps = {
  /** Stable id for `aria-labelledby`. */
  headingId: string;
  badgeText?: string;
  title: string;
  description?: string;
  children: ReactNode;
  /** Visual accent for the section chrome. */
  tone?: "emerald" | "slate" | "amber";
};

const toneClass: Record<NonNullable<ProjectCommercialsStrandSectionProps["tone"]>, string> = {
  emerald: "ui-strand-section ui-strand-section--emerald",
  slate: "ui-strand-section",
  amber: "ui-strand-section ui-strand-section--amber",
};

/**
 * Closure 07 — sichtbare Gruppierung der Commercials-Stränge (A/B + unterstützende Blöcke).
 */
export function ProjectCommercialsStrandSection({
  headingId,
  badgeText,
  title,
  description,
  children,
  tone = "slate",
}: ProjectCommercialsStrandSectionProps) {
  return (
    <section className={`p-4 sm:p-5 ${toneClass[tone]}`} aria-labelledby={headingId}>
      <header className="ui-strand-section-header space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {badgeText ? <span className="ui-strand-badge">{badgeText}</span> : null}
          <h2 id={headingId} className="text-base font-semibold ui-text-strong">
            {title}
          </h2>
        </div>
        {description ? <p className="text-sm leading-relaxed ui-text-secondary">{description}</p> : null}
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}
