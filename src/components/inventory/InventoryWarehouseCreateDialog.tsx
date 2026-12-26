"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CreatableCategoryCombobox } from "@/components/ui/creatable-category-combobox";
import { InventoryFormDialogShell } from "@/components/inventory/InventoryFormDialogShell";
import { useT } from "@/i18n/useT";
import { createWarehouseAction } from "@/app/(main)/dashboard/inventory/articles/actions";
import { cn } from "@/lib/utils";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogSingleColumnClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";
import {
  warehouseLocationOptions,
  type WarehouseLocationAddress,
} from "@/lib/inventory/warehouse-location-options";
import { Routes } from "@/lib/routes";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  locations: WarehouseLocationAddress[];
};

export function InventoryWarehouseCreateDialog({ open, onOpenChange, locations }: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [locationId, setLocationId] = useState("");
  const locationOptions = warehouseLocationOptions(locations);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set("location_id", locationId);
    startTransition(async () => {
      await createWarehouseAction(formData);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <InventoryFormDialogShell
      chrome="sheet"
      open={open}
      onOpenChange={(next) => {
        if (!next) setLocationId("");
        onOpenChange(next);
      }}
      title={t("inventory.createWarehouse")}
      description={t("inventory.warehouseDialogDescription")}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={pending}>
            {t("common.create")}
          </Button>
        </>
      }
    >
      <div className={formDialogSingleColumnClass}>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colWarehouseCode")}</span>
          <Input
            id="warehouse_code"
            name="code"
            required
            className={cn(formDialogControlClass, formSheetControlClass)}
          />
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colWarehouse")}</span>
          <Input
            id="warehouse_name"
            name="name"
            required
            className={cn(formDialogControlClass, formSheetControlClass)}
          />
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colLocation")}</span>
          <CreatableCategoryCombobox
            id="warehouse_location"
            value={locationId}
            onChange={setLocationId}
            options={locationOptions}
            placeholder={t("inventory.warehouseLocationPlaceholder")}
            searchPlaceholder={t("inventory.warehouseLocationSearchPlaceholder")}
            emptyLabel={t("inventory.warehouseLocationEmpty")}
            className={formSheetControlClass}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {t("inventory.warehouseLocationHint")}{" "}
            <Link href={Routes.company.locations} className={shellInlineLinkClasses("text-xs")}>
              {t("company.addressesAndLocations.title")}
            </Link>
          </p>
        </label>
      </div>
    </InventoryFormDialogShell>
  );
}
