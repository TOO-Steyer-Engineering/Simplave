"use client";

type HandoverItem = {
  jurisdictionCode: string;
  handoverStatus: string;
  requiredSignoffsApproved: boolean;
  openBlockingIssuesCount: number;
  openBlockingResidualRisksCount: number;
  preLegalFreezeSnapshotPresent: boolean;
  latestHandoverSnapshotId: string | null;
};

type Props = { items: HandoverItem[] };

export function LegalHandoverAdminClient({ items }: Props) {
  return (
    <div className="ui-section p-4">
      <p className="text-sm text-[var(--shell-text-secondary)]">
        {items.length} Jurisdiktionen im Handover
      </p>
    </div>
  );
}
