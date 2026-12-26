"use client";

import dynamic from "next/dynamic";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useT } from "@/i18n/useT";

const PunchClockClient = dynamic(
  () =>
    import("@/app/(main)/dashboard/self-service/timetracking/PunchClockClient").then(
      (mod) => mod.PunchClockClient,
    ),
  { ssr: false },
);

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string | null;
};

export function TimeTrackingPunchDialog({ open, onOpenChange, employeeId }: Props) {
  const t = useT();

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      {open ? (
        <>
          <SheetHeader className="shrink-0">
            <SheetTitle>{t("selfService.punch.title")}</SheetTitle>
          </SheetHeader>
          <ModalDialogBody variant="form" inset="sheet">
            {employeeId ? (
              <PunchClockClient employeeId={employeeId} embedded />
            ) : (
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>{t("selfService.noEmployeeProfile")}</p>
                <p>{t("selfService.contactHR")}</p>
              </div>
            )}
          </ModalDialogBody>
        </>
      ) : null}
    </CreateSideSheet>
  );
}
