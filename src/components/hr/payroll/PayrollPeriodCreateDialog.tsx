"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import {
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogFooterClass,
  formDialogFormClass,
  formDialogSingleColumnClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";

type LegalEntity = { id: string; name: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  legalEntities: LegalEntity[];
  onCreate: (year: number, month: number, legalEntityId: string | null) => void;
};

export function PayrollPeriodCreateDialog({
  open,
  onOpenChange,
  legalEntities,
  onCreate,
}: Props) {
  const t = useT();
  const base = "dashboard.personnel.hrCore.payroll";
  const now = new Date();
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [legalEntityId, setLegalEntityId] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onCreate(parseInt(year, 10), parseInt(month, 10), legalEntityId || null);
    onOpenChange(false);
    setYear(String(now.getFullYear()));
    setMonth(String(now.getMonth() + 1));
    setLegalEntityId("");
  }

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t(`${base}.periodsSection.newPeriod`)}</SheetTitle>
      </SheetHeader>
      <form onSubmit={handleSubmit} className={formDialogFormClass}>
        <ModalDialogBody variant="form" inset="sheet">
          <div className={formDialogSingleColumnClass}>
            <div className={formDialogFieldClass}>
              <Label htmlFor="payroll-period-year" className={formDialogFieldLabelClass}>
                {t(`${base}.periodsSection.year`)}
              </Label>
              <Input
                id="payroll-period-year"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                required
                className={cn(formDialogControlClass, formSheetControlClass)}
              />
            </div>
            <div className={formDialogFieldClass}>
              <Label htmlFor="payroll-period-month" className={formDialogFieldLabelClass}>
                {t(`${base}.periodsSection.month`)}
              </Label>
              <NativeSelect
                id="payroll-period-month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className={formDialogControlClass}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                  <option key={m} value={m}>{t(`${base}.monthNames.${m}`)}</option>
                ))}
              </NativeSelect>
            </div>
            <div className={formDialogFieldClass}>
              <Label htmlFor="payroll-period-employer" className={formDialogFieldLabelClass}>
                {t(`${base}.periodsSection.employer`)}
              </Label>
              <NativeSelect
                id="payroll-period-employer"
                value={legalEntityId}
                onChange={(e) => setLegalEntityId(e.target.value)}
                className={formDialogControlClass}
              >
                <option value="">{t(`${base}.periodsSection.allEmployers`)}</option>
                {legalEntities.map((le) => (
                  <option key={le.id} value={le.id}>{le.name}</option>
                ))}
              </NativeSelect>
            </div>
          </div>
        </ModalDialogBody>
        <SheetFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" variant="default" size="sm">
            {t(`${base}.periodsSection.createPeriod`)}
          </Button>
        </SheetFooter>
      </form>
    </CreateSideSheet>
  );
}
