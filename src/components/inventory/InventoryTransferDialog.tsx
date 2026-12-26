"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { InventoryArticleSelectCombobox } from "@/components/inventory/InventoryArticleSelectCombobox";
import { InventoryFormDialogShell } from "@/components/inventory/InventoryFormDialogShell";
import { useT } from "@/i18n/useT";
import { transferStockAction } from "@/app/(main)/dashboard/inventory/articles/actions";
import type { InventoryArticleRow, InventoryWarehouseRow } from "@/lib/inventory/inventory-types";
import { quantityAfterTransfer } from "@/lib/inventory/inventory-browse-filters";
import { cn } from "@/lib/utils";
import {
  formDialogControlClass,
  formDialogFieldClass,
  formDialogFieldLabelClass,
  formDialogSingleColumnClass,
  formSheetControlClass,
} from "@/lib/ui/dialog-form-patterns";

export type InventoryTransferStockLevel = {
  article_id: string;
  warehouse_id: string;
  quantity_on_hand: number;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  articles: InventoryArticleRow[];
  warehouses: InventoryWarehouseRow[];
  stockLevels?: InventoryTransferStockLevel[];
};

export function InventoryTransferDialog({
  open,
  onOpenChange,
  articles,
  warehouses,
  stockLevels = [],
}: Props) {
  const t = useT();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [articleId, setArticleId] = useState("");
  const [fromWarehouseId, setFromWarehouseId] = useState("");
  const [toWarehouseId, setToWarehouseId] = useState("");
  const [quantity, setQuantity] = useState("");

  const qty = Number.parseFloat(quantity) || 0;
  const fromOnHand =
    stockLevels.find((row) => row.article_id === articleId && row.warehouse_id === fromWarehouseId)
      ?.quantity_on_hand ?? 0;
  const toOnHand =
    stockLevels.find((row) => row.article_id === articleId && row.warehouse_id === toWarehouseId)
      ?.quantity_on_hand ?? 0;
  const showAfter = Boolean(articleId && fromWarehouseId && toWarehouseId && qty > 0);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.set("article_id", articleId);
    startTransition(async () => {
      await transferStockAction(formData);
      onOpenChange(false);
      setArticleId("");
      setFromWarehouseId("");
      setToWarehouseId("");
      setQuantity("");
      router.refresh();
    });
  }

  const afterFrom = useMemo(
    () => quantityAfterTransfer(fromOnHand, qty, "from"),
    [fromOnHand, qty],
  );
  const afterTo = useMemo(() => quantityAfterTransfer(toOnHand, qty, "to"), [toOnHand, qty]);

  return (
    <InventoryFormDialogShell
      chrome="sheet"
      open={open}
      onOpenChange={onOpenChange}
      title={t("inventory.transferStock")}
      description={t("inventory.transferDialogDescription")}
      onSubmit={handleSubmit}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" disabled={pending || !articleId}>
            {t("inventory.transferStock")}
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
          <span className={formDialogFieldLabelClass}>{t("inventory.fromWarehouse")}</span>
          <NativeSelect
            id="from_warehouse_id"
            name="from_warehouse_id"
            required
            className={cn(formDialogControlClass, formSheetControlClass)}
            value={fromWarehouseId}
            onChange={(e) => setFromWarehouseId(e.target.value)}
          >
            <option value="">{t("inventory.selectWarehouse")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.toWarehouse")}</span>
          <NativeSelect
            id="to_warehouse_id"
            name="to_warehouse_id"
            required
            className={cn(formDialogControlClass, formSheetControlClass)}
            value={toWarehouseId}
            onChange={(e) => setToWarehouseId(e.target.value)}
          >
            <option value="">{t("inventory.selectWarehouse")}</option>
            {warehouses.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colQuantity")}</span>
          <Input
            id="transfer_quantity"
            name="quantity"
            type="number"
            step="0.01"
            min="0.01"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className={cn(formDialogControlClass, formSheetControlClass)}
          />
        </label>
        {showAfter ? (
          <p className="text-xs text-[var(--shell-text-secondary)]">
            {t("inventory.afterTransferFrom", { qty: String(afterFrom) })}
            {" · "}
            {t("inventory.afterTransferTo", { qty: String(afterTo) })}
          </p>
        ) : null}
        <label className={formDialogFieldClass}>
          <span className={formDialogFieldLabelClass}>{t("inventory.colNotes")}</span>
          <Textarea
            id="transfer_notes"
            name="notes"
            rows={3}
            className={cn("min-h-[4rem]", formSheetControlClass)}
          />
        </label>
      </div>
    </InventoryFormDialogShell>
  );
}
