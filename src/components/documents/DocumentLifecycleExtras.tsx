import type { ReactNode } from "react";

/** Technische Lifecycle-Panels einklappen — Fachfelder bleiben oben sichtbar. */
export function DocumentLifecycleExtras({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="rounded-xl border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <summary className="cursor-pointer select-none text-sm font-medium text-[var(--shell-text-secondary)]">
        {title}
      </summary>
      <div className="mt-4 space-y-4">{children}</div>
    </details>
  );
}
