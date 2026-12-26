"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TimeTrackingPunchDialog } from "@/components/self-service/TimeTrackingPunchDialog";
import { useT } from "@/i18n/useT";

export function DashboardPunchClockTrigger({ employeeId }: { employeeId: string | null }) {
  const t = useT();
  const [open, setOpen] = useState(false);

  if (!employeeId) return null;

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        {t("selfService.punch.title")}
      </Button>
      <TimeTrackingPunchDialog open={open} onOpenChange={setOpen} employeeId={employeeId} />
    </>
  );
}
