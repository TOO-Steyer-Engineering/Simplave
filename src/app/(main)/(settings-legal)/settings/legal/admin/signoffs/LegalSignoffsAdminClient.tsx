"use client";

type Props = {
  signoffs: unknown[];
  jurisdictionFilter: string | null;
};

export function LegalSignoffsAdminClient({ signoffs }: Props) {
  return (
    <div className="ui-section p-4">
      <p className="text-sm text-[var(--shell-text-secondary)]">
        {signoffs.length} Sign-offs
      </p>
    </div>
  );
}
