"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect } from "@/components/ui/native-select";
import { InventoryFormDialogShell } from "@/components/inventory/InventoryFormDialogShell";
import { useT } from "@/i18n/useT";
import { createStockCountAction } from "@/app/(main)/dashboard/inventory/articles/actions";
import type { InventoryWarehouseRow } from "@/lib/inventory/inventory-types";
import { cn } from "@/lib/utils";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogSingleColumnClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouses: InventoryWarehouseRow[];
};

export function InventoryCountCreateDialog({ open, onOpenChange, warehouses }: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      await createStockCountAction(formData);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <InventoryFormDialogShell
      chrome="sheet"
      open={open}
      onOpenChange={onOpenChange}
      title={t("inventory.createCount")}
      description={t("inventory.countDialogDescription")}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {t("inventory.createCount")}
          </Button>
        </>
      }
    >
      <div className={formDialogSingleColumnClass}>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colWarehouse")}</span>
          <NativeSelect
            name="warehouse_id"
            required
            className={cn(formDialogControlClass, formSheetControlClass)}
          >
            <option value="">{t("inventory.selectWarehouse")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.code} — {w.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.countDate")}</span>
          <DatePicker name="count_date" className={cn("w-full", formSheetControlClass)} />
        </label>
      </div>
    </InventoryFormDialogShell>
  );
}
