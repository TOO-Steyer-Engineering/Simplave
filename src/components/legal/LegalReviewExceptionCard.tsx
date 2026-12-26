"use client";

type Props = { tenantId: string };

export function LegalReviewExceptionCard({ tenantId }: Props) {
  return (
    <div className="ui-section p-4">
      <p className="text-sm text-[var(--shell-text-secondary)]">
        Review-Exceptions für Tenant {tenantId.slice(0, 8)}…
      </p>
    </div>
  );
}
