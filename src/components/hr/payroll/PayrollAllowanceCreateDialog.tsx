"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { NativeSelect } from "@/components/ui/native-select";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import {
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { DatePicker } from "@/components/ui/date-picker";
import { useT } from "@/i18n/useT";
import { PAYROLL_ALLOWANCE_TYPES } from "@/lib/hr/payroll-allowance-create";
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

type Employee = { id: string; first_name: string | null; last_name: string | null };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: Employee[];
  onCreate: (input: {
    employeeId: string;
    type: string;
    name: string;
    amount: string;
    isTaxable: boolean;
    isSvRelevant: boolean;
    validFrom: string;
  }) => void;
};

export function PayrollAllowanceCreateDialog({
  open,
  onOpenChange,
  employees,
  onCreate,
}: Props) {
  const t = useT();
  const base = "dashboard.personnel.hrCore.payroll.allowances";
  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState<string>(PAYROLL_ALLOWANCE_TYPES[0]);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [isTaxable, setIsTaxable] = useState(true);
  const [isSvRelevant, setIsSvRelevant] = useState(true);
  const [validFrom, setValidFrom] = useState(() => new Date().toISOString().slice(0, 10));

  function reset() {
    setEmployeeId("");
    setType(PAYROLL_ALLOWANCE_TYPES[0]);
    setName("");
    setAmount("");
    setIsTaxable(true);
    setIsSvRelevant(true);
    setValidFrom(new Date().toISOString().slice(0, 10));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onCreate({
      employeeId,
      type,
      name,
      amount,
      isTaxable,
      isSvRelevant,
      validFrom,
    });
    onOpenChange(false);
    reset();
  }

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t(`${base}.create`)}</SheetTitle>
      </SheetHeader>
      <form onSubmit={handleSubmit} className={formDialogFormClass}>
        <ModalDialogBody variant="form" inset="sheet">
          <div className={formDialogSingleColumnClass}>
            <div className={formDialogFieldClass}>
              <Label htmlFor="payroll-allowance-employee" className={formDialogFieldLabelClass}>
                {t(`${base}.table.employee`)}
              </Label>
              <NativeSelect
                id="payroll-allowance-employee"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className={formDialogControlClass}
                required
              >
                <option value="">{t(`${base}.selectEmployee`)}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {`${emp.last_name ?? ""} ${emp.first_name ?? ""}`.trim() || emp.id}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className={formDialogFieldClass}>
              <Label htmlFor="payroll-allowance-type" className={formDialogFieldLabelClass}>
                {t(`${base}.table.type`)}
              </Label>
              <NativeSelect
                id="payroll-allowance-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className={formDialogControlClass}
                required
              >
                {PAYROLL_ALLOWANCE_TYPES.map((code) => (
                  <option key={code} value={code}>
                    {t(`${base}.types.${code}`)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className={formDialogFieldClass}>
              <Label htmlFor="payroll-allowance-name" className={formDialogFieldLabelClass}>
                {t(`${base}.table.label`)}
              </Label>
              <Input
                id="payroll-allowance-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className={cn(formDialogControlClass, formSheetControlClass)}
              />
            </div>
            <div className={formDialogFieldClass}>
              <Label htmlFor="payroll-allowance-amount" className={formDialogFieldLabelClass}>
                {t(`${base}.table.amount`)}
              </Label>
              <Input
                id="payroll-allowance-amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                required
                className={cn(formDialogControlClass, formSheetControlClass)}
              />
            </div>
            <div className={formDialogFieldClass}>
              <Label htmlFor="payroll-allowance-from" className={formDialogFieldLabelClass}>
                {t(`${base}.validFrom`)}
              </Label>
              <DatePicker
                id="payroll-allowance-from"
                name="valid_from"
                value={validFrom}
                onChange={setValidFrom}
                required
                aria-label={t(`${base}.validFrom`)}
                className={cn(formDialogControlClass, formSheetControlClass)}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={isTaxable}
                onCheckedChange={(checked) => setIsTaxable(Boolean(checked))}
              />
              {t(`${base}.table.taxable`)}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={isSvRelevant}
                onCheckedChange={(checked) => setIsSvRelevant(Boolean(checked))}
              />
              {t(`${base}.table.svRelevant`)}
            </label>
          </div>
        </ModalDialogBody>
        <SheetFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit">{t("common.create")}</Button>
        </SheetFooter>
      </form>
    </CreateSideSheet>
  );
}
