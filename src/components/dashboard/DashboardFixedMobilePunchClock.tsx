"use client";

import { PunchClockWidget } from "@/components/dashboard/PunchClockWidget";
import { useIsMobile } from "@/hooks/use-mobile";
import { useT } from "@/i18n/useT";

/** Feste Stempeluhr oben im Dashboard — nur Handy, nur mit Employee-Datensatz. */
export function DashboardFixedMobilePunchClock({ employeeId }: { employeeId: string | null }) {
  const isMobile = useIsMobile();
  const t = useT();

  if (!isMobile || employeeId == null) return null;

  return (
    <div className="mb-3 shrink-0" data-dashboard-mobile-punch-clock>
      <PunchClockWidget
        title={t("dashboard.panels.punchClock")}
        chart="list"
        supportedCharts={["list"]}
        editMode={false}
        onChangeChart={() => {}}
        onRemove={() => {}}
      />
    </div>
  );
}
