"use client";

type Props = {
  risks: unknown[];
  jurisdictionFilter: string | null;
  statusFilter: string | null;
  severityFilter: string | null;
};

export function LegalRisksAdminClient({ risks }: Props) {
  return (
    <div className="ui-section p-4">
      <p className="text-sm text-[var(--shell-text-secondary)]">
        {risks.length} Risiken im Register
      </p>
    </div>
  );
}
