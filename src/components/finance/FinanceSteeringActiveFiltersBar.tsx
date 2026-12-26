import type { ReactNode } from "react";

/** Aktive Filter-Zusammenfassung im Seiteninhalt (ohne Filter-Buttons — die sitzen im Shell-Header). */
export function FinanceSteeringActiveFiltersBar({ summary }: { summary: ReactNode }) {
  return <div className="ui-section shrink-0 p-3">{summary}</div>;
}
