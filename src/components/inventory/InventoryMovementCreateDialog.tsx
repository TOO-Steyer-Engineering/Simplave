"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { InventoryArticleSelectCombobox } from "@/components/inventory/InventoryArticleSelectCombobox";
import { InventoryFormDialogShell } from "@/components/inventory/InventoryFormDialogShell";
import { useT } from "@/i18n/useT";
import { createMovementAction } from "@/app/(main)/dashboard/inventory/articles/actions";
import type { InventoryArticleRow, InventoryWarehouseRow } from "@/lib/inventory/inventory-types";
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
  articles: InventoryArticleRow[];
  warehouses: InventoryWarehouseRow[];
};

export function InventoryMovementCreateDialog({
  open,
  onOpenChange,
  articles,
  warehouses,
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [articleId, setArticleId] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set("article_id", articleId);
    startTransition(async () => {
      await createMovementAction(formData);
      onOpenChange(false);
      setArticleId("");
      router.refresh();
    });
  }

  return (
    <InventoryFormDialogShell
      chrome="sheet"
      open={open}
      onOpenChange={onOpenChange}
      title={t("inventory.createMovement")}
      description={t("inventory.movementDialogDescription")}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={pending || !articleId}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className={formDialogSingleColumnClass}>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colArticle")}</span>
          <InventoryArticleSelectCombobox
            value={articleId}
            onChange={setArticleId}
            articles={articles}
            required
            className={formSheetControlClass}
          />
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colWarehouse")}</span>
          <NativeSelect
            id="movement_warehouse_id"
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
          <span className={formDialogFieldLabelClass}>{t("inventory.colMovementType")}</span>
          <NativeSelect
            id="movement_type"
            name="movement_type"
            defaultValue="in"
            className={cn(formDialogControlClass, formSheetControlClass)}
          >
            <option value="in">{t("inventory.movementType.in")}</option>
            <option value="out">{t("inventory.movementType.out")}</option>
            <option value="adjustment">{t("inventory.movementType.adjustment")}</option>
          </NativeSelect>
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colQuantity")}</span>
          <Input
            id="quantity"
            name="quantity"
            type="number"
            step="0.01"
            min="0.01"
            required
            className={cn(formDialogControlClass, formSheetControlClass)}
          />
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colNotes")}</span>
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            className={cn("min-h-[4rem]", formSheetControlClass)}
          />
        </label>
      </div>
    </InventoryFormDialogShell>
  );
}
