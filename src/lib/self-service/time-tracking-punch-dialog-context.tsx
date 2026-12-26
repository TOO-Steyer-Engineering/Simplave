"use client";

import * as React from "react";
import { TimeTrackingPunchDialog } from "@/components/self-service/TimeTrackingPunchDialog";

type TimeTrackingPunchDialogContextValue = {
  employeeId: string | null;
  open: boolean;
  setOpen: (open: boolean) => void;
};

const TimeTrackingPunchDialogContext =
  React.createContext<TimeTrackingPunchDialogContextValue | null>(null);

export function TimeTrackingPunchDialogProvider({
  employeeId,
  children,
}: {
  employeeId: string | null;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const value = React.useMemo(
    () => ({ employeeId, open, setOpen }),
    [employeeId, open],
  );

  return (
    <TimeTrackingPunchDialogContext.Provider value={value}>
      {children}
    </TimeTrackingPunchDialogContext.Provider>
  );
}

export function useTimeTrackingPunchDialog() {
  const ctx = React.useContext(TimeTrackingPunchDialogContext);
  if (!ctx) {
    throw new Error("useTimeTrackingPunchDialog must be used within TimeTrackingPunchDialogProvider");
  }
  return ctx;
}

export function TimeTrackingPunchDialogHost() {
  const { employeeId, open, setOpen } = useTimeTrackingPunchDialog();
  return <TimeTrackingPunchDialog open={open} onOpenChange={setOpen} employeeId={employeeId} />;
}
