"use client";

import { BarList, type BarItem } from "@/components/charts/BarList";
import { DonutChart, type DonutSegment } from "@/components/charts/DonutChart";

type Props = {
  closureTitle: string;
  lifecycleTitle: string;
  agingTitle: string;
  emptyLabel: string;
  closureSegments: DonutSegment[];
  lifecycleSegments: DonutSegment[];
  agingItems: BarItem[];
  closureCenter: number;
  lifecycleCenter: number;
};

export function VendorPaymentDistributionCharts({
  closureTitle,
  lifecycleTitle,
  agingTitle,
  emptyLabel,
  closureSegments,
  lifecycleSegments,
  agingItems,
  closureCenter,
  lifecycleCenter,
}: Props) {
  return (
    <section className="ui-section p-4" aria-label="Verteilungen">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr_1.15fr]">
        <div className="min-h-[12rem] space-y-2">
          <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{closureTitle}</h3>
          <DonutChart
            segments={closureSegments}
            centerValue={closureCenter}
            centerLabel={closureTitle}
            emptyLabel={emptyLabel}
            size={132}
          />
        </div>
        <div className="min-h-[12rem] space-y-2">
          <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{lifecycleTitle}</h3>
          <DonutChart
            segments={lifecycleSegments}
            centerValue={lifecycleCenter}
            centerLabel={lifecycleTitle}
            emptyLabel={emptyLabel}
            size={132}
          />
        </div>
        <div className="min-h-[12rem] space-y-2">
          <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{agingTitle}</h3>
          <BarList items={agingItems} emptyLabel={emptyLabel} />
        </div>
      </div>
    </section>
  );
}
