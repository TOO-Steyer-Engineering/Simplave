"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useT } from "@/i18n/useT";
import { financeViewDialogHeaderClass } from "@/components/finance/FinanceViewDialogParts";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { modalDialogViewContentClass } from "@/lib/ui/dialog-form-patterns";
import { SelfServiceLeaveClient } from "./leave/page";
import { SelfServiceQualificationsClient } from "./qualifications/page";
import { SelfServiceAssetsClient } from "./assets/page";
import { TimeTrackingMonthClient } from "./timetracking/TimeTrackingMonthClient";

export type SelfServiceQuickActionModal = "leave" | "timetracking" | "qualifications" | "assets" | null;

type Props = {
  open: SelfServiceQuickActionModal;
  onOpenChange: (open: SelfServiceQuickActionModal) => void;
  employeeId: string;
};

export function SelfServiceHubQuickActionDialogs({ open, onOpenChange, employeeId }: Props) {
  const t = useT();

  const close = () => onOpenChange(null);

  return (
    <>
      <Dialog open={open === "leave"} onOpenChange={(next) => !next && close()}>
        <DialogContent className={modalDialogViewContentClass}>
          <DialogHeader className={financeViewDialogHeaderClass}>
            <DialogTitle>{t("selfService.leave")}</DialogTitle>
          </DialogHeader>
          <ModalDialogBody>
            <SelfServiceLeaveClient embedded />
          </ModalDialogBody>
        </DialogContent>
      </Dialog>

      <Dialog open={open === "timetracking"} onOpenChange={(next) => !next && close()}>
        <DialogContent className={modalDialogViewContentClass}>
          <DialogHeader className={financeViewDialogHeaderClass}>
            <DialogTitle>{t("selfService.timesheet.monthListTitle")}</DialogTitle>
          </DialogHeader>
          <ModalDialogBody>
            <TimeTrackingMonthClient employeeId={employeeId} />
          </ModalDialogBody>
        </DialogContent>
      </Dialog>

      <Dialog open={open === "qualifications"} onOpenChange={(next) => !next && close()}>
        <DialogContent className={modalDialogViewContentClass}>
          <DialogHeader className={financeViewDialogHeaderClass}>
            <DialogTitle>{t("selfService.myQualifications")}</DialogTitle>
          </DialogHeader>
          <ModalDialogBody>
            <SelfServiceQualificationsClient embedded />
          </ModalDialogBody>
        </DialogContent>
      </Dialog>

      <Dialog open={open === "assets"} onOpenChange={(next) => !next && close()}>
        <DialogContent className={modalDialogViewContentClass}>
          <DialogHeader className={financeViewDialogHeaderClass}>
            <DialogTitle>{t("selfService.myEquipment")}</DialogTitle>
          </DialogHeader>
          <ModalDialogBody>
            <SelfServiceAssetsClient embedded />
          </ModalDialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
