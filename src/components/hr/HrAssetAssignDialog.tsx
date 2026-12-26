"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CreateSideSheet } from "@/components/ui/create-side-sheet";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import { assignAssetAction } from "@/app/(main)/dashboard/inventory/assets/actions";
import type { HrAssetRow, HrEmployeeOption } from "@/lib/hr/assets-types";
import {
  formDialogFieldStackClass,
  formDialogFooterClass,
} from "@/lib/ui/dialog-form-patterns";
import { ModalDialogBody } from "@/components/ui/modal-dialog-body";
import { SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset: HrAssetRow | null;
  employees: HrEmployeeOption[];
};

export function HrAssetAssignDialog({ open, onOpenChange, asset, employees }: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    if (asset) formData.set("asset_id", asset.id);
    startTransition(async () => {
      await assignAssetAction(formData);
      onOpenChange(false);
      router.refresh();
    });
  }

  if (!asset) return null;

  return (
    <CreateSideSheet open={open} onOpenChange={onOpenChange}>
      <SheetHeader className="shrink-0">
        <SheetTitle>{t("dashboard.personnel.hrCore.assets.assign")}</SheetTitle>
      </SheetHeader>
      <form action={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ModalDialogBody variant="form" inset="sheet" className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {asset.asset_number} – {asset.name}
        </p>
        <div className={formDialogFieldStackClass}>
          <Label>{t("dashboard.personnel.hrCore.assets.assignForm.employeeLabel")}</Label>
          <NativeSelect name="employee_id" required>
            <option value="">{t("dashboard.personnel.hrCore.assets.form.pleaseChoose")}</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.first_name} {e.last_name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className={formDialogFieldStackClass}>
          <Label>{t("dashboard.personnel.hrCore.assets.assignForm.conditionAtAssign")}</Label>
          <NativeSelect name="condition_at_assignment" defaultValue="GOOD">
            <option value="NEW">{t("dashboard.personnel.hrCore.assets.assignForm.conditionNew")}</option>
            <option value="GOOD">{t("dashboard.personnel.hrCore.assets.assignForm.conditionGood")}</option>
            <option value="FAIR">{t("dashboard.personnel.hrCore.assets.assignForm.conditionFair")}</option>
            <option value="POOR">{t("dashboard.personnel.hrCore.assets.assignForm.conditionPoor")}</option>
          </NativeSelect>
        </div>
        <div className={formDialogFieldStackClass}>
          <Label>{t("dashboard.personnel.hrCore.assets.assignForm.notes")}</Label>
          <Textarea name="notes_at_assignment" rows={2} />
        </div>
        </ModalDialogBody>
        <SheetFooter className={formDialogFooterClass}>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {t("dashboard.personnel.hrCore.assets.assignForm.submit")}
          </Button>
        </SheetFooter>
      </form>
    </CreateSideSheet>
  );
}
